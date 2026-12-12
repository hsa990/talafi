import { createHash } from 'node:crypto';
import type { Prisma, ReconClass } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { AppError } from '../errors';
import type { Actor } from '../actor';
import { reconcile, type CanonicalStatus, type InputCount, type InputEvent, type ReconRowResult } from '@/lib/domain/recon';
import { traceHypotheses } from '@/lib/domain/hypotheses';

export const CUTOFF_TOLERANCE_MINS = 30;

/**
 * The newest ERP + WMS snapshot pair whose cutoffs agree (within tolerance). A newer export without its
 * partner is reported as `waiting` instead of being reconciled against a different point in time, which
 * would mark every row non-comparable. With no matching pair at all, fall back to the latest of each.
 */
export async function latestBatches(tenantId: string) {
  const list = (kind: 'ERP_SNAPSHOT' | 'WMS_SNAPSHOT') =>
    db.importBatch.findMany({ where: { tenantId, kind, status: { in: ['ACCEPTED', 'PARTIAL'] }, cutoffAt: { not: null } }, orderBy: [{ cutoffAt: 'desc' }, { createdAt: 'desc' }], take: 30 });
  const [erps, wmss] = await Promise.all([list('ERP_SNAPSHOT'), list('WMS_SNAPSHOT')]);
  const tol = CUTOFF_TOLERANCE_MINS * 60_000;
  let best: { erp: (typeof erps)[number]; wms: (typeof wmss)[number]; at: number } | null = null;
  for (const e of erps) {
    const w = wmss.find((x) => Math.abs(x.cutoffAt!.getTime() - e.cutoffAt!.getTime()) <= tol);
    if (!w) continue;
    const at = Math.min(e.cutoffAt!.getTime(), w.cutoffAt!.getTime());
    if (!best || at > best.at) best = { erp: e, wms: w, at };
  }
  const erp = best?.erp ?? erps[0] ?? null;
  const wms = best?.wms ?? wmss[0] ?? null;
  const pairedAt = best ? Math.max(best.erp.cutoffAt!.getTime(), best.wms.cutoffAt!.getTime()) : null;
  const waiting = pairedAt === null ? [] : [...erps, ...wmss].filter((b) => b.cutoffAt!.getTime() > pairedAt + tol).map((b) => ({ id: b.id, kind: b.kind, fileName: b.fileName, cutoffAt: b.cutoffAt!.toISOString() }));
  return { erp, wms, paired: !!best, waiting };
}

export async function loadReconInputs(tenantId: string, erpBatchId: string, wmsBatchId: string) {
  const [erpB, wmsB, site] = await Promise.all([
    db.importBatch.findFirst({ where: { id: erpBatchId, tenantId } }),
    db.importBatch.findFirst({ where: { id: wmsBatchId, tenantId } }),
    db.site.findFirst({ where: { tenantId } }),
  ]);
  if (!erpB || !wmsB || !site) throw new AppError('NO_SNAPSHOTS', 'Import both an ERP and a WMS snapshot first', 422);
  const cutoff = new Date(Math.max(erpB.cutoffAt!.getTime(), wmsB.cutoffAt!.getTime()));
  const [erpRows, wmsRows, maps, events, counts, firstEvent] = await Promise.all([
    db.snapshotRow.findMany({ where: { tenantId, batchId: erpB.id } }),
    db.snapshotRow.findMany({ where: { tenantId, batchId: wmsB.id } }),
    db.inventoryStatusMapping.findMany({ where: { tenantId, source: 'ERP' } }),
    db.inventoryEvent.findMany({ where: { tenantId, effectiveAt: { lte: cutoff } }, select: { id: true, source: true, sourceEventId: true, businessRef: true, type: true, skuId: true, locationId: true, quantity: true, effectiveAt: true, recordedAt: true, reversalOfSourceEventId: true } }),
    db.physicalCount.findMany({ where: { tenantId, countedAt: { lte: cutoff } }, select: { id: true, skuId: true, locationId: true, observedQty: true, countedAt: true } }),
    db.inventoryEvent.findFirst({ where: { tenantId }, orderBy: { effectiveAt: 'asc' }, select: { effectiveAt: true } }),
  ]);
  const net = new Map(maps.map((m) => [m.rawStatus, m.netOfReservations]));
  return {
    erpB,
    wmsB,
    site,
    cutoff,
    erp: erpRows.map((r) => ({ skuId: r.skuId, clientId: r.clientId, status: r.status as CanonicalStatus, qty: r.quantity, netOfReservations: net.get(r.rawStatus) ?? false })),
    wms: wmsRows.map((r) => ({ skuId: r.skuId, clientId: r.clientId, locationId: r.locationId!, status: r.status as CanonicalStatus, qty: r.quantity })),
    events: events.map((e) => ({ ...e, qty: e.quantity, type: e.type as InputEvent['type'] })) as InputEvent[],
    counts: counts as InputCount[],
    feedFrom: firstEvent?.effectiveAt ?? null,
  };
}

const CASE_CLASSES: ReconClass[] = ['OVERDUE_POSTING', 'SUSPECTED_DUPLICATE', 'CONFIRMED_DIGITAL_DISCREPANCY', 'MISSING_IN_ERP', 'MISSING_IN_WMS', 'NON_COMPARABLE'];

export async function runReconciliation(actor: Actor, opts: { erpBatchId?: string; wmsBatchId?: string } = {}) {
  let erpBatchId = opts.erpBatchId;
  let wmsBatchId = opts.wmsBatchId;
  if (!erpBatchId || !wmsBatchId) {
    const l = await latestBatches(actor.tenantId);
    if (!l.erp || !l.wms) throw new AppError('NO_SNAPSHOTS', 'Import both an ERP and a WMS snapshot before running reconciliation', 422);
    erpBatchId ??= l.erp.id;
    wmsBatchId ??= l.wms.id;
  }
  const inp = await loadReconInputs(actor.tenantId, erpBatchId, wmsBatchId);
  const cfg = {
    erpCutoff: inp.erpB.cutoffAt!,
    wmsCutoff: inp.wmsB.cutoffAt!,
    cutoffToleranceMins: CUTOFF_TOLERANCE_MINS,
    postingGraceMins: inp.site.postingGraceMins,
    physicalStaleHours: inp.site.physicalStaleHours,
    eventFeedCompleteFrom: inp.feedFrom,
  };
  // Idempotent rerun: same inputs (batches + evidence + config) return the existing run.
  const inputsHash = createHash('sha256')
    .update(JSON.stringify({ erpBatchId, wmsBatchId, ev: inp.events.length, evMax: inp.events.reduce((m, e) => Math.max(m, e.recordedAt.getTime()), 0), c: inp.counts.map((c) => c.id).sort(), cfg }))
    .digest('hex');
  const existing = await db.reconciliationRun.findUnique({ where: { tenantId_inputsHash: { tenantId: actor.tenantId, inputsHash } } });
  if (existing) return { runId: existing.id, reused: true };

  const { rows, totals } = reconcile(inp.erp, inp.wms, inp.events, inp.counts, cfg);
  const reports = await db.fieldReport.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, kind: true, skuId: true, locationId: true, quantity: true, createdAt: true, sourceAckAt: true } });

  return db.$transaction(
    async (tx) => {
      const run = await tx.reconciliationRun.create({
        data: { tenantId: actor.tenantId, siteId: inp.site.id, cutoffAt: inp.cutoff, erpBatchId, wmsBatchId, inputsHash, totals: totals as unknown as Prisma.InputJsonValue, createdById: actor.userId },
      });
      await tx.reconciliationRow.createMany({ data: rows.map((r) => toRowData(actor.tenantId, run.id, r)) });
      // Open (or link) exception cases for actionable rows. Pending postings stay visible, no case yet.
      const openCases = await tx.exceptionCase.findMany({ where: { tenantId: actor.tenantId, state: { notIn: ['RESOLVED', 'CANCELLED', 'PARTIALLY_RESOLVED'] } }, select: { id: true, reconRowKey: true } });
      const openKeys = new Set(openCases.map((c) => c.reconRowKey));
      let caseSeq = await tx.exceptionCase.count({ where: { tenantId: actor.tenantId } });
      const skus = new Map((await tx.sku.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, name: true } })).map((s) => [s.id, s]));
      let opened = 0;
      for (const r of rows) {
        // A row that is non-comparable only because the two sources are from different times is a data
        // freshness condition shown on the run, not an exception for each SKU.
        const cutoffOnly = r.classification === 'NON_COMPARABLE' && r.reasons.every((x) => x.code === 'CUTOFF_MISMATCH');
        const actionable = (CASE_CLASSES.includes(r.classification as ReconClass) && !cutoffOnly) || r.physicalState === 'MISMATCH';
        const key = `${r.skuId}|${r.bucket}`;
        if (!actionable || openKeys.has(key)) continue;
        caseSeq++;
        const sku = skus.get(r.skuId);
        const ev = inp.events.filter((e) => e.skuId === r.skuId);
        const hyps = traceHypotheses(r, ev, inp.counts.filter((c) => c.skuId === r.skuId), reports.filter((x) => x.skuId === r.skuId));
        const c = await tx.exceptionCase.create({
          data: {
            tenantId: actor.tenantId,
            caseNo: `EX-${String(caseSeq).padStart(4, '0')}`,
            skuId: r.skuId,
            clientId: r.clientId,
            runId: run.id,
            reconRowKey: key,
            title: `${sku?.code ?? ''} ${r.classification === 'MATCHED' ? 'PHYSICAL_MISMATCH' : r.classification}`,
            priority: r.classification === 'CONFIRMED_DIGITAL_DISCREPANCY' || r.physicalState === 'MISMATCH' ? 2 : 3,
            rootCauseCode: hyps[0]?.code ?? null,
            rootCauseStatus: hyps.length ? 'SUSPECTED' : 'UNKNOWN',
            openedAt: actor.now,
            hypotheses: { create: hyps.map((h) => ({ tenantId: actor.tenantId, code: h.code, status: h.code === 'UNEXPLAINED' ? 'UNKNOWN' : 'SUSPECTED', score: h.score, evidence: h.evidence as unknown as Prisma.InputJsonValue, missingInfo: h.missingInfo })) },
            actions: { create: { tenantId: actor.tenantId, createdAt: actor.now, actorId: actor.userId, toState: 'OPEN', kind: 'OPENED_FROM_RECONCILIATION', note: null, data: { runId: run.id, classification: r.classification, physicalState: r.physicalState } } },
          },
        });
        await audit(tx, actor, { entity: 'ExceptionCase', entityId: c.id, action: 'CASE_OPENED', next: { caseNo: c.caseNo, runId: run.id }, correlationId: actor.correlationId });
        opened++;
      }
      await audit(tx, actor, { entity: 'ReconciliationRun', entityId: run.id, action: 'RECON_RUN_CREATED', next: { totals, casesOpened: opened, cutoff: inp.cutoff.toISOString() }, correlationId: actor.correlationId });
      return { runId: run.id, reused: false, casesOpened: opened };
    },
    { timeout: 120_000 },
  );
}

function toRowData(tenantId: string, runId: string, r: ReconRowResult): Prisma.ReconciliationRowCreateManyInput {
  return {
    tenantId,
    runId,
    skuId: r.skuId,
    clientId: r.clientId,
    status: r.bucket === 'OUTBOUND' ? 'STAGED' : (r.bucket as never),
    erpQty: r.erpQty,
    wmsQty: r.wmsQty,
    physicalQty: r.physicalQty,
    erpWmsDelta: r.erpWmsDelta,
    wmsPhysDelta: r.wmsPhysDelta,
    classification: r.classification,
    physicalState: r.physicalState,
    reasons: r.reasons as unknown as Prisma.InputJsonValue,
    evidence: r.evidence as unknown as Prisma.InputJsonValue,
    pendingDueAt: r.pendingDueAt,
  };
}

export async function latestRun(tenantId: string) {
  return db.reconciliationRun.findFirst({ where: { tenantId }, orderBy: { createdAt: 'desc' } });
}

/**
 * Evidence-time trace for one SKU (used by the investigation step). A blind count taken after the
 * snapshot cutoff belongs to the next reconciliation run, so instead of waiting for tomorrow's exports this
 * evaluates the same deterministic hypothesis rules on the evidence as it stood at each count: the WMS
 * quantity recorded at that position when it was counted (snapshot rolled forward through imported
 * events) against what was observed. Nothing is persisted here; the caller records what it uses.
 */
export async function traceForSku(actor: Actor, skuId: string) {
  const counts = await db.physicalCount.findMany({ where: { tenantId: actor.tenantId, skuId, blind: true, countedAt: { lte: actor.now } }, orderBy: { countedAt: 'desc' } });
  const latestByLoc = new Map<string, (typeof counts)[number]>();
  for (const c of counts) if (!latestByLoc.has(c.locationId)) latestByLoc.set(c.locationId, c);
  const latest = [...latestByLoc.values()];
  const lr = await latestRun(actor.tenantId);
  const recon = lr ? await db.reconciliationRow.findFirst({ where: { runId: lr.id, skuId, status: 'SELLABLE' } }) : null;
  const locations = latest.map((c) => ({
    locationId: c.locationId,
    wmsQty: c.systemQtyAtCount,
    countId: c.id,
    observedQty: c.observedQty,
    countedAt: c.countedAt.toISOString(),
    rolledForwardQty: c.observedQty,
    state: (c.systemQtyAtCount === null ? 'NOT_IN_WMS' : c.systemQtyAtCount === c.observedQty ? 'MATCHED' : 'MISMATCH') as 'MATCHED' | 'MISMATCH' | 'NOT_IN_WMS',
  }));
  const recorded = latest.reduce((s, c) => s + (c.systemQtyAtCount ?? 0), 0);
  const observed = latest.reduce((s, c) => s + c.observedQty, 0);
  const since = new Date(actor.now.getTime() - 14 * 86_400_000);
  const events = await db.inventoryEvent.findMany({ where: { tenantId: actor.tenantId, skuId, effectiveAt: { gte: since, lte: actor.now } }, orderBy: { effectiveAt: 'asc' } });
  const reports = await db.fieldReport.findMany({ where: { tenantId: actor.tenantId, skuId }, select: { id: true, kind: true, locationId: true, quantity: true, createdAt: true, sourceAckAt: true } });
  const row: ReconRowResult = {
    key: `${skuId}|SELLABLE`,
    skuId,
    clientId: recon?.clientId ?? '',
    bucket: 'SELLABLE' as ReconRowResult['bucket'],
    erpQty: recon?.erpQty ?? null,
    wmsQty: recon?.wmsQty ?? null,
    physicalQty: latest.length ? observed : null,
    erpWmsDelta: recon?.erpWmsDelta ?? null,
    wmsPhysDelta: latest.length ? recorded - observed : null,
    classification: (recon?.classification ?? 'MATCHED') as ReconRowResult['classification'],
    physicalState: locations.some((l) => l.state === 'MISMATCH') ? 'MISMATCH' : latest.length ? 'MATCHED' : 'NONE',
    reasons: [],
    pendingDueAt: null,
    evidence: { eventIds: events.map((e) => e.id), countIds: latest.map((c) => c.id), locations },
  } as unknown as ReconRowResult;
  const inEvents = events.map((e) => ({ id: e.id, source: e.source, sourceEventId: e.sourceEventId, businessRef: e.businessRef, type: e.type, skuId: e.skuId, locationId: e.locationId, quantity: e.quantity, qty: e.quantity, effectiveAt: e.effectiveAt, recordedAt: e.recordedAt, reversalOfSourceEventId: e.reversalOfSourceEventId })) as unknown as InputEvent[];
  const hypotheses = traceHypotheses(row, inEvents, latest as unknown as InputCount[], reports.map((r) => ({ ...r, kind: r.kind as 'DAMAGE' | 'RETURN' })));
  const unackedDamage = reports.filter((r) => r.kind === 'DAMAGE' && !r.sourceAckAt).length;
  const picks = events.filter((e) => e.type === 'PICK').length;
  const unbookedReturns = reports.filter((r) => r.kind === 'RETURN' && !r.sourceAckAt).length;
  const receipts = events.filter((e) => e.type === 'RECEIPT').length;
  // What each rule looked at, so "unexplained" reads as "checked and not matched", never as "not checked".
  const checks = [
    { code: 'POSTING_DELAY', looked: 'ERP vs WMS classification', found: row.classification === 'PENDING_POSTING' || row.classification === 'OVERDUE_POSTING' },
    { code: 'DUPLICATE_POSTING', looked: 'duplicate source events', found: row.classification === 'SUSPECTED_DUPLICATE' },
    { code: 'UNRECORDED_DAMAGE', looked: `${unackedDamage} unacknowledged damage report(s)`, found: unackedDamage > 0 },
    { code: 'WRONG_LOCATION', looked: `${latest.length} counted position(s)`, found: hypotheses.some((h) => h.code === 'WRONG_LOCATION') },
    { code: 'PICK_QUANTITY_ERROR', looked: `${picks} pick event(s) in 14 days`, found: hypotheses.some((h) => h.code === 'PICK_QUANTITY_ERROR') },
    { code: 'RECEIVING_DISCREPANCY', looked: `${receipts} receipt event(s) in 14 days`, found: hypotheses.some((h) => h.code === 'RECEIVING_DISCREPANCY') },
    { code: 'RETURNS_NOT_BOOKED', looked: `${unbookedReturns} unbooked return report(s)`, found: unbookedReturns > 0 },
  ];
  return {
    row: { erp: row.erpQty, wms: row.wmsQty, recordedAtCount: latest.length ? recorded : null, observed: latest.length ? observed : null, difference: latest.length ? observed - recorded : null, physicalState: row.physicalState, classification: row.classification },
    hypotheses,
    checks,
    eventsConsidered: events.length,
  };
}
