/**
 * Floor workflow. Blind counts: the expected quantity is computed and stored server-side only;
 * nothing returned from this module to a FLOOR_OPERATOR contains expected/recorded quantities.
 */
import type { ReportKind, ReportStatus } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { conflict, forbidden, invalid, notFound } from '../errors';
import type { Actor } from '../actor';
import { latestRun } from './recon';

export const SAFETY_CHECKS: Record<string, string[]> = {
  FLOOR: ['PPE_WORN', 'AREA_CLEAR'],
  UPPER_RACK: ['PPE_WORN', 'AREA_CLEAR', 'EQUIPMENT_INSPECTED', 'QUALIFIED_OPERATOR'],
  LIVE_AISLE: ['PPE_WORN', 'AREA_CLEAR', 'ACCESS_WINDOW_CONFIRMED', 'SPOTTER_PRESENT'],
};

/** Operator-safe task view: no quantities of any kind. */
export async function myTasks(actor: Actor) {
  const tasks = await db.countTask.findMany({
    where: { tenantId: actor.tenantId, assignedToId: actor.userId, status: { in: ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED', 'SUBMITTED', 'DEFERRED_SAFETY'] } },
    orderBy: [{ status: 'asc' }, { scheduledStartMin: 'asc' }],
  });
  const skus = new Map((await db.sku.findMany({ where: { tenantId: actor.tenantId, id: { in: tasks.map((t) => t.skuId) } } })).map((s) => [s.id, s]));
  const locs = new Map((await db.location.findMany({ where: { tenantId: actor.tenantId, id: { in: tasks.map((t) => t.locationId) } } })).map((l) => [l.id, l]));
  return tasks.map((t) => {
    const s = skus.get(t.skuId)!;
    const l = locs.get(t.locationId)!;
    return {
      id: t.id,
      version: t.version,
      kind: t.kind,
      status: t.status,
      durationMins: t.durationMins,
      scheduledStartMin: t.scheduledStartMin,
      dueAt: t.dueAt?.toISOString() ?? null,
      deferReason: t.deferReason,
      sku: { code: s.code, name: s.name, nameAr: s.nameAr, uom: s.baseUom },
      location: { code: l.code, zone: l.zone, level: l.level, safetyClass: l.safetyClass, accessFromMin: l.accessFromMin, accessToMin: l.accessToMin },
      safetyChecks: SAFETY_CHECKS[l.safetyClass] ?? SAFETY_CHECKS.FLOOR!,
    };
  });
}

/** Recorded WMS quantity at a position as of `at` (latest snapshot + imported events after it). Server only. */
export async function recordedAt(tenantId: string, skuId: string, locationId: string, at: Date): Promise<number | null> {
  const run = await latestRun(tenantId);
  if (!run?.wmsBatchId) return null;
  const snap = await db.snapshotRow.aggregate({ where: { tenantId, batchId: run.wmsBatchId, skuId, locationId, status: { in: ['SELLABLE', 'RESERVED'] } }, _sum: { quantity: true } });
  const batch = await db.importBatch.findUnique({ where: { id: run.wmsBatchId } });
  const ev = await db.inventoryEvent.aggregate({ where: { tenantId, source: 'WMS', skuId, locationId, effectiveAt: { gt: batch!.cutoffAt!, lte: at } }, _sum: { quantity: true } });
  return (snap._sum.quantity ?? 0) + (ev._sum.quantity ?? 0);
}

export async function startTask(actor: Actor, taskId: string, version: number) {
  const t = await db.countTask.findFirst({ where: { id: taskId, tenantId: actor.tenantId } });
  if (!t) throw notFound('Task');
  if (t.assignedToId !== actor.userId) throw forbidden('This task is assigned to someone else');
  if (!['ASSIGNED', 'RECOUNT_REQUESTED'].includes(t.status)) throw conflict('Task cannot be started in its current state', 'INVALID_STATE');
  const r = await db.countTask.updateMany({ where: { id: taskId, version }, data: { status: 'IN_PROGRESS', version: { increment: 1 } } });
  if (!r.count) throw conflict('Task changed since you opened it. Refresh and try again.', 'STALE_VERSION');
  return { status: 'IN_PROGRESS' as const, version: version + 1 };
}

export async function deferUnsafe(actor: Actor, taskId: string, reason: string) {
  const t = await db.countTask.findFirst({ where: { id: taskId, tenantId: actor.tenantId } });
  if (!t) throw notFound('Task');
  if (t.assignedToId !== actor.userId && actor.role !== 'SUPERVISOR') throw forbidden();
  if (['SUBMITTED', 'CANCELLED'].includes(t.status)) throw conflict('Task already closed', 'INVALID_STATE');
  await db.$transaction(async (tx) => {
    await tx.countTask.update({ where: { id: taskId }, data: { status: 'DEFERRED_SAFETY', deferReason: reason.slice(0, 200), version: { increment: 1 } } });
    // Make the stall visible where the supervisor works the case (its history), not only as a control-tower count.
    if (t.caseId) {
      const kase = await tx.exceptionCase.findUnique({ where: { id: t.caseId } });
      if (kase) await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId: kase.id, actorId: actor.userId, fromState: kase.state, toState: null, kind: 'COUNT_DEFERRED_SAFETY', note: reason.slice(0, 200), data: { taskId } } });
    }
    await audit(tx, actor, { entity: 'CountTask', entityId: taskId, action: 'TASK_DEFERRED_SAFETY', prev: { status: t.status }, next: { status: 'DEFERRED_SAFETY' }, reason, correlationId: actor.correlationId });
  });
  return { status: 'DEFERRED_SAFETY' as const };
}

export async function submitCount(actor: Actor, taskId: string, input: { observedQty: number; uom: string; idempotencyKey: string; checks: string[]; version: number }) {
  // Idempotent replay: the same key returns the same acknowledgement without a second count.
  const prior = await db.physicalCount.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (prior) {
    if (prior.tenantId !== actor.tenantId || prior.countedById !== actor.userId) throw conflict('Idempotency key already used', 'IDEMPOTENCY_CONFLICT');
    return { status: 'SUBMITTED' as const, countId: prior.id, replayed: true };
  }
  const t = await db.countTask.findFirst({ where: { id: taskId, tenantId: actor.tenantId } });
  if (!t) throw notFound('Task');
  if (t.assignedToId !== actor.userId) throw forbidden('This task is assigned to someone else');
  if (!['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED'].includes(t.status)) throw conflict('This task is not open for counting', 'INVALID_STATE');
  if (t.version !== input.version) throw conflict('Task changed since you opened it. Refresh and try again.', 'STALE_VERSION');
  const [loc, sku] = await Promise.all([db.location.findUnique({ where: { id: t.locationId } }), db.sku.findUnique({ where: { id: t.skuId } })]);
  if (!loc || !sku) throw notFound('Position');
  if (input.uom !== sku.baseUom) throw invalid(`Count in ${sku.baseUom}`, { uom: 'UOM_MISMATCH' });
  const needed = SAFETY_CHECKS[loc.safetyClass] ?? SAFETY_CHECKS.FLOOR!;
  const missing = needed.filter((c) => !input.checks.includes(c));
  if (missing.length) throw invalid('Complete the safety checks before counting', { checks: missing.join(',') }, 'SAFETY_CHECKS_INCOMPLETE');
  if (loc.requiredQualification) {
    const u = await db.user.findUnique({ where: { id: actor.userId } });
    if (!u?.qualifications.includes(loc.requiredQualification)) throw forbidden('This location needs a qualified operator');
  }
  const system = await recordedAt(actor.tenantId, t.skuId, t.locationId, actor.now);
  return db.$transaction(async (tx) => {
    const upd = await tx.countTask.updateMany({ where: { id: t.id, version: t.version }, data: { status: 'SUBMITTED', version: { increment: 1 } } });
    if (!upd.count) throw conflict('Task changed since you opened it. Refresh and try again.', 'STALE_VERSION');
    const c = await tx.physicalCount.create({
      data: { tenantId: actor.tenantId, skuId: t.skuId, locationId: t.locationId, observedQty: input.observedQty, systemQtyAtCount: system, countType: 'BLIND_COUNT', uom: input.uom, countedAt: actor.now, countedById: actor.userId, taskId: t.id, blind: true, safetyChecks: input.checks, idempotencyKey: input.idempotencyKey },
    });
    // Link to the open case for this SKU (system transition VERIFICATION_ASSIGNED -> EVIDENCE_RECEIVED).
    const kase = t.caseId ? await tx.exceptionCase.findUnique({ where: { id: t.caseId } }) : await tx.exceptionCase.findFirst({ where: { tenantId: actor.tenantId, skuId: t.skuId, state: { notIn: ['RESOLVED', 'CANCELLED', 'PARTIALLY_RESOLVED'] } } });
    if (kase) {
      const to = kase.state === 'VERIFICATION_ASSIGNED' ? 'EVIDENCE_RECEIVED' : kase.state;
      await tx.exceptionCase.update({ where: { id: kase.id }, data: { state: to, version: { increment: 1 } } });
      await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId: kase.id, actorId: actor.userId, fromState: kase.state, toState: to, kind: 'BLIND_COUNT_RECEIVED', data: { countId: c.id, taskId: t.id } } });
    } else if (system !== null && system !== input.observedQty) {
      // A blind count that disagrees with records opens a case (evidence-led), e.g. hidden discrepancy.
      const n = await tx.exceptionCase.count({ where: { tenantId: actor.tenantId } });
      const nc = await tx.exceptionCase.create({
        data: {
          tenantId: actor.tenantId, caseNo: `EX-${String(n + 1).padStart(4, '0')}`, skuId: t.skuId, clientId: sku.clientId, locationId: t.locationId, reconRowKey: `${t.skuId}|SELLABLE`,
          title: `${sku.code} PHYSICAL_MISMATCH`, state: 'EVIDENCE_RECEIVED', priority: 2, rootCauseStatus: 'UNKNOWN', openedAt: actor.now,
          hypotheses: { create: { tenantId: actor.tenantId, code: 'UNEXPLAINED', status: 'UNKNOWN', score: 10, evidence: { countIds: [c.id], eventIds: [], reportIds: [] }, missingInfo: ['EVENT_HISTORY_FOR_WINDOW'] } },
          actions: { create: { tenantId: actor.tenantId, actorId: actor.userId, toState: 'EVIDENCE_RECEIVED', kind: 'OPENED_FROM_BLIND_COUNT', data: { countId: c.id } } },
        },
      });
      await tx.countTask.update({ where: { id: t.id }, data: { caseId: nc.id } });
    }
    await audit(tx, actor, { entity: 'PhysicalCount', entityId: c.id, action: 'BLIND_COUNT_SUBMITTED', next: { taskId: t.id, location: loc.code, sku: sku.code }, correlationId: actor.correlationId });
    return { status: 'SUBMITTED' as const, countId: c.id, replayed: false };
  });
}

export async function createFieldReport(actor: Actor, input: { kind: ReportKind; skuId: string; locationId: string; quantity: number; reason: string; safeToHandle: boolean; idempotencyKey: string }) {
  const prior = await db.fieldReport.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (prior) {
    if (prior.tenantId !== actor.tenantId || prior.reportedById !== actor.userId) throw conflict('Idempotency key already used', 'IDEMPOTENCY_CONFLICT');
    return { id: prior.id, status: prior.status, replayed: true };
  }
  const [sku, loc] = await Promise.all([
    db.sku.findFirst({ where: { id: input.skuId, tenantId: actor.tenantId } }),
    db.location.findFirst({ where: { id: input.locationId, tenantId: actor.tenantId } }),
  ]);
  if (!sku || !loc) throw notFound('SKU or location');
  // Returns are never sellable on receipt; damage goes to quarantine. No automatic sellable release.
  const status: ReportStatus = input.kind === 'RETURN' ? 'PENDING_INSPECTION' : 'QUARANTINED';
  return db.$transaction(async (tx) => {
    const r = await tx.fieldReport.create({ data: { tenantId: actor.tenantId, kind: input.kind, skuId: sku.id, locationId: loc.id, quantity: input.quantity, reason: input.reason.slice(0, 120), safeToHandle: input.safeToHandle, status, reportedById: actor.userId, idempotencyKey: input.idempotencyKey, createdAt: actor.now } });
    await audit(tx, actor, { entity: 'FieldReport', entityId: r.id, action: input.kind === 'RETURN' ? 'RETURN_RECEIVED' : 'DAMAGE_REPORTED', next: { status, quantity: input.quantity, safeToHandle: input.safeToHandle }, correlationId: actor.correlationId });
    return { id: r.id, status, replayed: false };
  });
}

const DISPOSITIONS: Record<ReportKind, ReportStatus[]> = {
  RETURN: ['RELEASED_SELLABLE', 'QUARANTINED', 'RETURN_TO_VENDOR'],
  DAMAGE: ['RETURN_TO_VENDOR', 'WRITE_OFF_PROPOSED', 'RELEASED_SELLABLE'],
};

export async function decideFieldReport(actor: Actor, id: string, decision: ReportStatus, note: string) {
  if (actor.role !== 'SUPERVISOR') throw forbidden('Only a supervisor can decide a disposition');
  const r = await db.fieldReport.findFirst({ where: { id, tenantId: actor.tenantId } });
  if (!r) throw notFound('Report');
  if (r.reportedById === actor.userId) throw forbidden('You cannot decide a report you raised');
  if (!['PENDING_INSPECTION', 'QUARANTINED'].includes(r.status)) throw conflict('Report already decided', 'INVALID_STATE');
  if (!DISPOSITIONS[r.kind].includes(decision)) throw invalid('Disposition not allowed for this report');
  if (decision === 'RELEASED_SELLABLE' && note.trim().length < 5) throw invalid('Explain the inspection result before releasing to sellable', { note: 'REQUIRED' });
  await db.$transaction(async (tx) => {
    // Conditional write: only the first of two concurrent decisions can succeed.
    const upd = await tx.fieldReport.updateMany({ where: { id, tenantId: actor.tenantId, status: r.status }, data: { status: decision, decidedById: actor.userId, decisionNote: note.slice(0, 300) } });
    if (!upd.count) throw conflict('Report already decided', 'INVALID_STATE');
    await audit(tx, actor, { entity: 'FieldReport', entityId: id, action: 'DISPOSITION_DECIDED', prev: { status: r.status }, next: { status: decision }, reason: note, correlationId: actor.correlationId });
  });
  return { status: decision };
}

/** Simulated source acknowledgment (clearly labelled) — real mode waits for the next source export. */
export async function acknowledgeFieldReport(actor: Actor, id: string) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(actor.role)) throw forbidden();
  const r = await db.fieldReport.findFirst({ where: { id, tenantId: actor.tenantId } });
  if (!r) throw notFound('Report');
  if (r.sourceAckAt) return { sourceAckAt: r.sourceAckAt };
  await db.$transaction(async (tx) => {
    await tx.fieldReport.update({ where: { id }, data: { sourceAckAt: actor.now } });
    await audit(tx, actor, { entity: 'FieldReport', entityId: id, action: 'SOURCE_ACK_SIMULATED', next: { mode: 'SIMULATED_ADAPTER' }, correlationId: actor.correlationId });
  });
  return { sourceAckAt: actor.now };
}

export async function fieldReports(tenantId: string) {
  return db.fieldReport.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 100 });
}

/** Supervisor/controller read model for floor reports (codes and names resolved). */
export async function fieldReportsView(actor: Actor) {
  if (!['SUPERVISOR', 'INVENTORY_CONTROLLER', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  const rs = await fieldReports(actor.tenantId);
  const [skus, locs, users] = await Promise.all([
    db.sku.findMany({ where: { tenantId: actor.tenantId, id: { in: rs.map((r) => r.skuId) } }, select: { id: true, code: true, name: true, nameAr: true } }),
    db.location.findMany({ where: { tenantId: actor.tenantId, id: { in: rs.map((r) => r.locationId) } }, select: { id: true, code: true } }),
    db.user.findMany({ where: { id: { in: rs.flatMap((r) => [r.reportedById, r.decidedById].filter((x): x is string => !!x)) } }, select: { id: true, name: true, nameAr: true } }),
  ]);
  return rs.map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    quantity: r.quantity,
    reason: r.reason,
    safeToHandle: r.safeToHandle,
    decisionNote: r.decisionNote,
    sourceAckAt: r.sourceAckAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    sku: skus.find((x) => x.id === r.skuId) ?? null,
    locationCode: locs.find((x) => x.id === r.locationId)?.code ?? '?',
    reportedBy: users.find((u) => u.id === r.reportedById) ?? null,
    decidedBy: users.find((u) => u.id === r.decidedById) ?? null,
    mine: r.reportedById === actor.userId,
    allowed: DISPOSITIONS[r.kind],
  }));
}
export type FieldReportRow = Awaited<ReturnType<typeof fieldReportsView>>[number];
