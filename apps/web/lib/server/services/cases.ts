/**
 * Exception case workflow: list/detail, guarded transitions (optimistic version), correction proposals,
 * approval (segregation of duties), instruction export, source acknowledgment and re-verification.
 * TALAFI never edits ERP/WMS. Acknowledgment comes from a fresh source import; in the synthetic demo a
 * clearly labelled SIMULATED adapter produces that export.
 */
import type { CaseState, Prisma, Source } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { AppError, conflict, forbidden, invalid, notFound } from '../errors';
import type { Actor } from '../actor';
import { availableTransitions, checkTransition, type CaseFacts } from '@/lib/domain/case-machine';
import { toCsv } from '@/lib/domain/csv';
import { commitImport } from './imports';
import { latestBatches, latestRun, runReconciliation } from './recon';
import { getExposure } from './exposure';

const OPEN_STATES: CaseState[] = ['OPEN', 'TRIAGED', 'VERIFICATION_ASSIGNED', 'EVIDENCE_RECEIVED', 'INVESTIGATION', 'CORRECTION_PROPOSED', 'AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'ACK_RECEIVED', 'REVERIFIED', 'BLOCKED_CLIENT_DECISION'];
const DIGITAL_ONLY = ['PENDING_POSTING', 'OVERDUE_POSTING', 'SUSPECTED_DUPLICATE'];

function scopeClient(actor: Actor) {
  if (actor.role === 'FLOOR_OPERATOR') throw forbidden();
  return actor.role === 'CLIENT_VIEWER' ? { clientId: actor.clientId ?? '00000000-0000-0000-0000-000000000000' } : {};
}

export async function listCases(actor: Actor, opts: { state?: 'open' | 'closed' | 'all' } = {}) {
  const where: Prisma.ExceptionCaseWhereInput = { tenantId: actor.tenantId, ...scopeClient(actor) };
  if (opts.state === 'open' || !opts.state) where.state = { in: OPEN_STATES };
  if (opts.state === 'closed') where.state = { notIn: OPEN_STATES };
  const rows = await db.exceptionCase.findMany({ where, orderBy: [{ priority: 'asc' }, { openedAt: 'asc' }], include: { proposals: { select: { status: true } } } });
  const skus = new Map((await db.sku.findMany({ where: { tenantId: actor.tenantId, id: { in: rows.map((r) => r.skuId) } } })).map((s) => [s.id, s]));
  return rows.map((c) => ({
    id: c.id,
    caseNo: c.caseNo,
    title: c.title,
    state: c.state,
    priority: c.priority,
    skuCode: skus.get(c.skuId)?.code ?? '',
    skuName: skus.get(c.skuId)?.name ?? '',
    skuNameAr: skus.get(c.skuId)?.nameAr ?? '',
    rootCauseCode: c.rootCauseCode,
    rootCauseStatus: c.rootCauseStatus,
    openedAt: c.openedAt.toISOString(),
    resolvedAt: c.resolvedAt?.toISOString() ?? null,
    ageHours: Math.max(0, Math.round(((c.resolvedAt ?? actor.now).getTime() - c.openedAt.getTime()) / 3_600_000)),
    pendingApproval: c.proposals.some((p) => p.status === 'PROPOSED') && c.state === 'AWAITING_APPROVAL',
  }));
}

export async function gatherFacts(actor: Actor, caseId: string): Promise<CaseFacts & { classification: string | null }> {
  const c = await db.exceptionCase.findFirst({ where: { id: caseId, tenantId: actor.tenantId }, include: { proposals: true } });
  if (!c) throw notFound('Case');
  const site = await db.site.findFirst({ where: { tenantId: actor.tenantId } });
  const staleMs = (site?.physicalStaleHours ?? 72) * 3_600_000;
  const origin = c.runId ? await db.reconciliationRow.findFirst({ where: { runId: c.runId, skuId: c.skuId, status: 'SELLABLE' } }) : null;
  const openTask = await db.countTask.findFirst({ where: { tenantId: actor.tenantId, skuId: c.skuId, status: { in: ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED'] } } });
  const freshCount = await db.physicalCount.findFirst({ where: { tenantId: actor.tenantId, skuId: c.skuId, countedAt: { gte: new Date(c.openedAt.getTime() - staleMs), lte: actor.now } } });
  const draft = c.proposals.find((p) => p.status === 'PROPOSED');
  const approved = c.proposals.find((p) => p.status === 'APPROVED' || p.status === 'EXPORTED' || p.status === 'ACKNOWLEDGED');
  const ack = c.proposals.filter((p) => p.status === 'ACKNOWLEDGED' && p.ackAt);
  const lastAck = ack.length ? new Date(Math.max(...ack.map((p) => p.ackAt!.getTime()))) : null;
  // Re-verification needs a reconciliation run whose source cutoff is at/after the acknowledgment.
  const later = await db.reconciliationRun.findFirst({ where: { tenantId: actor.tenantId, ...(lastAck ? { cutoffAt: { gte: lastAck } } : { createdAt: { gt: c.openedAt } }), NOT: c.runId ? { id: c.runId } : undefined }, orderBy: { createdAt: 'desc' } });
  const laterRow = later ? await db.reconciliationRow.findFirst({ where: { runId: later.id, skuId: c.skuId, status: 'SELLABLE' } }) : null;
  const aligned = !!laterRow && laterRow.classification === 'MATCHED' && laterRow.physicalState !== 'MISMATCH';
  let remaining = 0;
  if (c.state === 'REVERIFIED') {
    const exp = await getExposure(actor);
    remaining = exp.rows.filter((r) => r.skuId === c.skuId && (r.state === 'CONFIRMED_SHORT' || r.state === 'PICK_LOCATION_SHORT')).reduce((s, r) => s + r.shortQty, 0);
  }
  return {
    classification: origin?.classification ?? null,
    isDigitalOnly: !!origin && DIGITAL_ONLY.includes(origin.classification) && origin.physicalState !== 'MISMATCH',
    hasOpenCountTask: !!openTask,
    hasSubmittedCountSinceOpen: !!freshCount,
    hasDraftProposal: !!draft,
    proposalProposedBy: draft?.proposedById ?? null,
    hasApprovedProposal: !!approved,
    hasAcknowledgment: !!lastAck,
    alignedAfterAck: !!lastAck && aligned,
    alignedWithoutCorrection: !lastAck && aligned,
    remainingShortUnits: remaining,
  };
}

export async function caseDetail(actor: Actor, id: string) {
  const c = await db.exceptionCase.findFirst({
    where: { id, tenantId: actor.tenantId, ...scopeClient(actor) },
    include: { hypotheses: { orderBy: { score: 'desc' } }, actions: { orderBy: { createdAt: 'asc' } }, proposals: { orderBy: { createdAt: 'asc' } } },
  });
  if (!c) throw notFound('Case');
  const internal = actor.role !== 'CLIENT_VIEWER';
  const [sku, row, tasks, counts, reports, users, locations] = await Promise.all([
    db.sku.findUnique({ where: { id: c.skuId } }),
    latestRun(actor.tenantId).then((r) => (r ? db.reconciliationRow.findFirst({ where: { runId: r.id, skuId: c.skuId, status: 'SELLABLE' } }) : null)),
    db.countTask.findMany({ where: { tenantId: actor.tenantId, skuId: c.skuId }, orderBy: { createdAt: 'desc' }, take: 10 }),
    db.physicalCount.findMany({ where: { tenantId: actor.tenantId, skuId: c.skuId }, orderBy: { countedAt: 'desc' }, take: 10 }),
    db.fieldReport.findMany({ where: { tenantId: actor.tenantId, skuId: c.skuId }, orderBy: { createdAt: 'desc' } }),
    db.user.findMany({ where: { memberships: { some: { tenantId: actor.tenantId } } }, select: { id: true, name: true, nameAr: true } }),
    db.location.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true } }),
  ]);
  const facts = await gatherFacts(actor, id);
  const userName = (uid: string | null) => (uid ? users.find((u) => u.id === uid) ?? null : null);
  const locCode = (lid: string | null) => (lid ? locations.find((l) => l.id === lid)?.code ?? null : null);
  const evidenceIds = new Set<string>(c.hypotheses.flatMap((h) => ((h.evidence as { eventIds?: string[] }).eventIds ?? [])));
  const events = internal && evidenceIds.size ? await db.inventoryEvent.findMany({ where: { tenantId: actor.tenantId, id: { in: [...evidenceIds] } }, orderBy: { effectiveAt: 'asc' } }) : [];
  return {
    case: { ...c, openedAt: c.openedAt.toISOString(), resolvedAt: c.resolvedAt?.toISOString() ?? null },
    sku: sku && { code: sku.code, name: sku.name, nameAr: sku.nameAr, uom: sku.baseUom, unitCostHalalas: internal ? sku.unitCostHalalas : null },
    reconRow: row,
    openingRow: internal && c.runId ? await db.reconciliationRow.findFirst({ where: { runId: c.runId, skuId: c.skuId, status: 'SELLABLE' }, select: { erpQty: true, wmsQty: true, physicalQty: true, runId: true } }) : null,
    latestRunCutoff: (await latestRun(actor.tenantId))?.cutoffAt.toISOString() ?? null,
    hypotheses: internal ? c.hypotheses : [],
    timeline: c.actions.map((a) => ({ ...a, actor: userName(a.actorId) })),
    proposals: c.proposals.map((p) => ({ ...p, proposedBy: userName(p.proposedById), approvedBy: userName(p.approvedById), locationCode: locCode(p.locationId) })),
    tasks: internal ? tasks.map((t) => ({ ...t, assignedTo: userName(t.assignedToId), locationCode: locCode(t.locationId) })) : [],
    counts: internal ? counts.map((k) => ({ ...k, countedBy: userName(k.countedById), locationCode: locCode(k.locationId) })) : [],
    reports: internal ? reports.map((r) => ({ ...r, locationCode: locCode(r.locationId) })) : [],
    events: events.map((e) => ({ id: e.id, source: e.source, sourceEventId: e.sourceEventId, businessRef: e.businessRef, type: e.type, quantity: e.quantity, effectiveAt: e.effectiveAt, recordedAt: e.recordedAt, locationCode: locCode(e.locationId) })),
    facts,
    actions: internal ? availableTransitions(c.state, actor.role).map((t) => ({ to: t.to, requiresReason: !!t.requiresReason, blockedBy: checkTransition(c.state, t.to, actor.role, actor.userId, facts, 'x'.repeat(5)).code ?? null })) : [],
  };
}

export async function transitionCase(actor: Actor, id: string, to: CaseState, version: number, reason: string | null) {
  const c = await db.exceptionCase.findFirst({ where: { id, tenantId: actor.tenantId } });
  if (!c) throw notFound('Case');
  if (c.version !== version) throw conflict('This case changed since you opened it. Refresh to see the latest.', 'STALE_VERSION');
  const facts = await gatherFacts(actor, id);
  const chk = checkTransition(c.state, to, actor.role, actor.userId, facts, reason);
  if (!chk.ok) throw new AppError(chk.code!, transitionMessage(chk.code!), chk.code === 'FORBIDDEN_ROLE' || chk.code === 'SELF_APPROVAL_FORBIDDEN' ? 403 : 409);
  return db.$transaction(async (tx) => {
    const upd = await tx.exceptionCase.updateMany({
      where: { id, version },
      data: { state: to, version: { increment: 1 }, ...(to === 'RESOLVED' || to === 'PARTIALLY_RESOLVED' || to === 'CANCELLED' ? { resolvedAt: actor.now } : {}), ...(to === 'OPEN' ? { resolvedAt: null } : {}) },
    });
    if (!upd.count) throw conflict('This case changed since you opened it. Refresh to see the latest.', 'STALE_VERSION');
    if (c.state === 'AWAITING_APPROVAL' && to === 'SOURCE_ACTION_PENDING') {
      await tx.correctionProposal.updateMany({ where: { caseId: id, status: 'PROPOSED' }, data: { status: 'APPROVED', approvedById: actor.userId, decisionReason: reason } });
    }
    if (c.state === 'AWAITING_APPROVAL' && to === 'INVESTIGATION') {
      await tx.correctionProposal.updateMany({ where: { caseId: id, status: 'PROPOSED' }, data: { status: 'REJECTED', approvedById: actor.userId, decisionReason: reason } });
    }
    await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId: id, actorId: actor.userId, fromState: c.state, toState: to, kind: 'TRANSITION', note: reason } });
    await audit(tx, actor, { entity: 'ExceptionCase', entityId: id, action: `CASE_${to}`, prev: { state: c.state, version }, next: { state: to, version: version + 1 }, reason, correlationId: actor.correlationId });
    return { state: to, version: version + 1 };
  });
}

function transitionMessage(code: string) {
  const m: Record<string, string> = {
    ILLEGAL_TRANSITION: 'That step is not allowed from the current state',
    FORBIDDEN_ROLE: 'Your role cannot take this step',
    REASON_REQUIRED: 'Give a reason of at least 5 characters',
    SYSTEM_ONLY: 'This step happens automatically when evidence or acknowledgment arrives',
    NO_ASSIGNED_COUNT_TASK: 'Assign a blind count first',
    PHYSICAL_EVIDENCE_REQUIRED: 'This case needs a fresh blind count before investigation',
    NO_EVIDENCE: 'No count has been submitted for this case yet',
    NO_DRAFT_PROPOSAL: 'Draft a correction first',
    SELF_APPROVAL_FORBIDDEN: 'You proposed this correction, so another supervisor must approve it',
    NOT_ALIGNED_IN_LATER_RUN: 'A later reconciliation run does not yet show this SKU aligned',
    NOT_REVERIFIED_BY_FRESH_SOURCE: 'Re-verification needs a reconciliation run on source data exported after the acknowledgment that shows the SKU aligned',
    SHORTAGE_REMAINS_USE_PARTIAL: 'Units are still short for open orders. Close as partially resolved with a reason.',
  };
  return m[code] ?? code;
}

export async function proposeCorrection(actor: Actor, caseId: string, input: { source: Source; locationCode?: string | null; deltaQty: number; reason: string; version: number }) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(actor.role)) throw forbidden();
  const c = await db.exceptionCase.findFirst({ where: { id: caseId, tenantId: actor.tenantId } });
  if (!c) throw notFound('Case');
  if (c.state !== 'INVESTIGATION' && c.state !== 'CORRECTION_PROPOSED') throw conflict('Corrections are drafted during investigation', 'INVALID_STATE');
  if (c.version !== input.version) throw conflict('This case changed since you opened it. Refresh to see the latest.', 'STALE_VERSION');
  if (input.deltaQty === 0) throw invalid('A correction must change the quantity', { deltaQty: 'NONZERO' });
  if (input.reason.trim().length < 5) throw invalid('Explain the evidence behind this correction', { reason: 'REQUIRED' });
  let locationId: string | null = null;
  if (input.source === 'WMS') {
    const loc = await db.location.findFirst({ where: { tenantId: actor.tenantId, code: input.locationCode ?? '' } });
    if (!loc) throw invalid('WMS corrections need a valid location', { locationCode: 'UNKNOWN_LOCATION' });
    locationId = loc.id;
  }
  return db.$transaction(async (tx) => {
    const p = await tx.correctionProposal.create({ data: { tenantId: actor.tenantId, caseId, source: input.source, skuId: c.skuId, locationId, deltaQty: input.deltaQty, reason: input.reason.slice(0, 500), proposedById: actor.userId, createdAt: actor.now } });
    await tx.exceptionCase.update({ where: { id: caseId }, data: { state: 'CORRECTION_PROPOSED', version: { increment: 1 } } });
    await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId, actorId: actor.userId, fromState: c.state, toState: 'CORRECTION_PROPOSED', kind: 'CORRECTION_DRAFTED', note: input.reason, data: { proposalId: p.id, source: input.source, deltaQty: input.deltaQty, locationCode: input.locationCode ?? null } } });
    await audit(tx, actor, { entity: 'CorrectionProposal', entityId: p.id, action: 'CORRECTION_PROPOSED', next: { source: input.source, deltaQty: input.deltaQty, locationId }, reason: input.reason, correlationId: actor.correlationId });
    return p;
  });
}

/** Approved, not yet exported correction instructions as a CSV for the source system owner. */
export async function exportInstructions(actor: Actor) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  const ps = await db.correctionProposal.findMany({ where: { tenantId: actor.tenantId, status: 'APPROVED' }, include: { case: true }, orderBy: { createdAt: 'asc' } });
  const skus = new Map((await db.sku.findMany({ where: { tenantId: actor.tenantId } })).map((s) => [s.id, s.code]));
  const locs = new Map((await db.location.findMany({ where: { tenantId: actor.tenantId } })).map((l) => [l.id, l.code]));
  const csv = toCsv(
    ['instruction_id', 'case_no', 'target_system', 'sku_code', 'location_code', 'adjust_qty', 'uom', 'reason', 'approved_at'],
    ps.map((p) => [p.id, p.case.caseNo, p.source, skus.get(p.skuId), p.locationId ? locs.get(p.locationId) : '', p.deltaQty, 'EA', p.reason, actor.now.toISOString()]),
  );
  if (ps.length) {
    await db.$transaction(async (tx) => {
      await tx.correctionProposal.updateMany({ where: { id: { in: ps.map((p) => p.id) } }, data: { status: 'EXPORTED', exportedAt: actor.now } });
      await audit(tx, actor, { entity: 'CorrectionProposal', entityId: 'batch', action: 'INSTRUCTIONS_EXPORTED', next: { count: ps.length, ids: ps.map((p) => p.id) }, correlationId: actor.correlationId });
    });
  }
  return { csv, count: ps.length };
}

/**
 * SIMULATED source adapter (synthetic demo tenant only): produces the ERP/WMS exports the source owner
 * would send after posting the approved instructions — previous snapshot rolled forward through the
 * imported events since its cutoff, plus the approved deltas — and imports them through the normal
 * import pipeline, then reconciles. Labelled SIMULATED_ADAPTER everywhere.
 */
export async function simulateSourceAck(actor: Actor, caseId: string) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(actor.role)) throw forbidden();
  const tenant = await db.tenant.findUnique({ where: { id: actor.tenantId } });
  if (!tenant?.isDemo) throw forbidden('The simulated adapter exists only in the synthetic demo. Import the next source export instead.');
  const c = await db.exceptionCase.findFirst({ where: { id: caseId, tenantId: actor.tenantId } });
  if (!c) throw notFound('Case');
  if (c.state !== 'SOURCE_ACTION_PENDING') throw conflict('Nothing is waiting for source acknowledgment on this case', 'INVALID_STATE');
  const ps = await db.correctionProposal.findMany({ where: { caseId, status: { in: ['APPROVED', 'EXPORTED'] } } });
  if (!ps.length) throw conflict('No approved correction to acknowledge', 'INVALID_STATE');
  const { erp, wms } = await latestBatches(actor.tenantId);
  if (!erp || !wms) throw conflict('No source snapshots to roll forward', 'NO_SNAPSHOTS');
  const cutoff = actor.now;
  const [skus, locs, clients] = await Promise.all([
    db.sku.findMany({ where: { tenantId: actor.tenantId } }),
    db.location.findMany({ where: { tenantId: actor.tenantId } }),
    db.client.findMany({ where: { tenantId: actor.tenantId } }),
  ]);
  const skuCode = new Map(skus.map((s) => [s.id, s.code]));
  const locCode = new Map(locs.map((l) => [l.id, l.code]));
  const cliCode = new Map(clients.map((x) => [x.id, x.code]));
  const iso = cutoff.toISOString();

  const build = async (batch: typeof erp, source: 'ERP' | 'WMS') => {
    const rows = await db.snapshotRow.findMany({ where: { batchId: batch.id } });
    const ev = await db.inventoryEvent.findMany({ where: { tenantId: actor.tenantId, source, effectiveAt: { gt: batch.cutoffAt!, lte: cutoff }, recordedAt: { lte: cutoff } } });
    const out = rows.map((r) => ({ ...r }));
    const target = (skuId: string, locationId: string | null) => out.find((r) => r.skuId === skuId && r.status === 'SELLABLE' && (source === 'ERP' || r.locationId === locationId));
    for (const e of ev) {
      const t = target(e.skuId, e.locationId);
      if (t) t.quantity += e.quantity;
    }
    for (const p of ps.filter((x) => x.source === source)) {
      const t = target(p.skuId, p.locationId);
      if (t) t.quantity += p.deltaQty;
      else throw conflict(`No ${source} row to apply the correction to`, 'ACK_TARGET_MISSING');
    }
    if (out.some((r) => r.quantity < 0)) throw conflict('Simulated export would go negative; review the correction', 'ACK_NEGATIVE');
    return source === 'ERP'
      ? toCsv(['sku_code', 'client_code', 'erp_status', 'quantity', 'uom', 'cutoff_at'], out.map((r) => [skuCode.get(r.skuId), cliCode.get(r.clientId), r.rawStatus, r.quantity, 'EA', iso]))
      : toCsv(['sku_code', 'client_code', 'location_code', 'wms_status', 'quantity', 'uom', 'cutoff_at'], out.map((r) => [skuCode.get(r.skuId), cliCode.get(r.clientId), r.locationId ? locCode.get(r.locationId) : '', r.rawStatus, r.quantity, 'EA', iso]));
  };
  const stamp = iso.replace(/[-:]/g, '').slice(0, 13);
  const e = await commitImport(actor, 'ERP_SNAPSHOT', `SIMULATED_ADAPTER-${c.caseNo}-erp-${stamp}.csv`, await build(erp, 'ERP'));
  const w = await commitImport(actor, 'WMS_SNAPSHOT', `SIMULATED_ADAPTER-${c.caseNo}-wms-${stamp}.csv`, await build(wms, 'WMS'));
  await db.$transaction(async (tx) => {
    await tx.correctionProposal.updateMany({ where: { id: { in: ps.map((p) => p.id) } }, data: { status: 'ACKNOWLEDGED', ackMode: 'SIMULATED_ADAPTER', ackAt: cutoff, ackBatchId: e.batchId } });
    await tx.exceptionCase.update({ where: { id: caseId }, data: { state: 'ACK_RECEIVED', version: { increment: 1 } } });
    await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId, actorId: actor.userId, fromState: c.state, toState: 'ACK_RECEIVED', kind: 'SOURCE_ACK_SIMULATED', data: { erpBatchId: e.batchId, wmsBatchId: w.batchId, mode: 'SIMULATED_ADAPTER' } } });
    await audit(tx, actor, { entity: 'ExceptionCase', entityId: caseId, action: 'SOURCE_ACK_SIMULATED', prev: { state: c.state }, next: { state: 'ACK_RECEIVED', erpBatchId: e.batchId, wmsBatchId: w.batchId }, correlationId: actor.correlationId });
  });
  const run = await runReconciliation(actor, { erpBatchId: e.batchId, wmsBatchId: w.batchId });
  return { erpBatchId: e.batchId, wmsBatchId: w.batchId, runId: run.runId };
}

/** Order-level decisions on an at-risk line. REALLOCATE needs fresh verified stock at the target. */
export async function decideOrderLine(actor: Actor, lineId: string, input: { decision: 'SHIP_PARTIAL' | 'HOLD' | 'REALLOCATE' | 'CLIENT_DECISION_REQUIRED' | 'CANCEL_REQUESTED'; reason: string; locationCode?: string; qty?: number }) {
  if (!['SUPERVISOR', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  if (input.reason.trim().length < 5) throw invalid('Give a reason', { reason: 'REQUIRED' });
  const line = await db.orderLine.findFirst({ where: { id: lineId, tenantId: actor.tenantId }, include: { allocations: true, order: true } });
  if (!line) throw notFound('Order line');
  if (line.status === 'SHIPPED' || line.status === 'CANCELLED') throw conflict('Line is closed', 'INVALID_STATE');
  return db.$transaction(async (tx) => {
    let allocationId: string | null = null;
    if (input.decision === 'REALLOCATE') {
      const loc = await tx.location.findFirst({ where: { tenantId: actor.tenantId, code: input.locationCode ?? '' } });
      if (!loc || !input.qty || input.qty <= 0) throw invalid('Reallocation needs a location and a positive quantity', { locationCode: 'REQUIRED', qty: 'POSITIVE' });
      const site = await tx.site.findFirst({ where: { tenantId: actor.tenantId } });
      const since = new Date(actor.now.getTime() - (site?.physicalStaleHours ?? 72) * 3_600_000);
      const count = await tx.physicalCount.findFirst({ where: { tenantId: actor.tenantId, skuId: line.skuId, locationId: loc.id, countedAt: { gte: since, lte: actor.now } }, orderBy: { countedAt: 'desc' } });
      if (!count) throw conflict('No fresh count at that location. Verify it before reallocating.', 'UNVERIFIED_TARGET');
      const quarantined = await tx.fieldReport.aggregate({ where: { tenantId: actor.tenantId, skuId: line.skuId, locationId: loc.id, status: { in: ['QUARANTINED', 'PENDING_INSPECTION', 'WRITE_OFF_PROPOSED'] } }, _sum: { quantity: true } });
      const claimed = await tx.allocation.aggregate({ where: { tenantId: actor.tenantId, skuId: line.skuId, locationId: loc.id, status: { not: 'RELEASED' } }, _sum: { quantity: true } });
      const free = count.observedQty - (quarantined._sum.quantity ?? 0) - (claimed._sum.quantity ?? 0);
      if (input.qty > free) throw conflict(`Only ${Math.max(0, free)} verified sellable units are free at ${loc.code}`, 'INSUFFICIENT_VERIFIED_STOCK');
      const a = await tx.allocation.create({ data: { tenantId: actor.tenantId, orderLineId: line.id, skuId: line.skuId, locationId: loc.id, quantity: input.qty, createdAt: actor.now } });
      allocationId = a.id;
    }
    const d = await tx.orderDecision.create({ data: { tenantId: actor.tenantId, orderLineId: line.id, decision: input.decision, reason: input.reason.slice(0, 300), decidedById: actor.userId, createdAt: actor.now } });
    await audit(tx, actor, { entity: 'OrderLine', entityId: line.id, action: `ORDER_${input.decision}`, next: { orderNo: line.order.orderNo, lineNo: line.lineNo, allocationId, qty: input.qty ?? null, location: input.locationCode ?? null }, reason: input.reason, correlationId: actor.correlationId });
    return { decisionId: d.id, allocationId };
  });
}

export async function recordDispatch(actor: Actor, lineId: string, input: { shippedQty: number; note?: string }) {
  if (!['SUPERVISOR', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  const line = await db.orderLine.findFirst({ where: { id: lineId, tenantId: actor.tenantId } });
  if (!line) throw notFound('Order line');
  if (input.shippedQty < 0 || input.shippedQty > line.quantity) throw invalid('Shipped quantity must be between 0 and the ordered quantity', { shippedQty: 'RANGE' });
  return db.$transaction(async (tx) => {
    const o = await tx.dispatchOutcome.create({ data: { tenantId: actor.tenantId, orderLineId: line.id, shippedQty: input.shippedQty, shortQty: line.quantity - input.shippedQty, recordedById: actor.userId, note: input.note ?? null, recordedAt: actor.now } });
    await tx.orderLine.update({ where: { id: line.id }, data: { status: 'SHIPPED' } });
    await audit(tx, actor, { entity: 'OrderLine', entityId: line.id, action: 'DISPATCH_RECORDED', next: { shippedQty: input.shippedQty, shortQty: line.quantity - input.shippedQty }, correlationId: actor.correlationId });
    return o;
  });
}
