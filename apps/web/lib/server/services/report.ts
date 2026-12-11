import { db } from '../db';
import type { Actor } from '../actor';
import { forbidden } from '../errors';
import { latestRun } from './recon';

interface EvidenceLoc { locationId: string; wmsQty: number | null; countId: string | null; observedQty: number | null; countedAt: string | null; rolledForwardQty: number | null; state: string }

export async function reconReport(actor: Actor, runId?: string) {
  if (actor.role === 'FLOOR_OPERATOR' || actor.role === 'CLIENT_VIEWER') throw forbidden();
  const run = runId ? await db.reconciliationRun.findFirst({ where: { id: runId, tenantId: actor.tenantId } }) : await latestRun(actor.tenantId);
  if (!run) return null;
  const [rows, skus, locs, batches, cases] = await Promise.all([
    db.reconciliationRow.findMany({ where: { runId: run.id } }),
    db.sku.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, name: true, nameAr: true, unitCostHalalas: true } }),
    db.location.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true } }),
    db.importBatch.findMany({ where: { tenantId: actor.tenantId, id: { in: [run.erpBatchId, run.wmsBatchId].filter((x): x is string => !!x) } } }),
    db.exceptionCase.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, caseNo: true, skuId: true, state: true }, orderBy: { openedAt: 'desc' } }),
  ]);
  const sku = new Map(skus.map((s) => [s.id, s]));
  const loc = new Map(locs.map((l) => [l.id, l.code]));
  const RANK: Record<string, number> = { CONFIRMED_DIGITAL_DISCREPANCY: 0, MISSING_IN_ERP: 1, MISSING_IN_WMS: 1, NON_COMPARABLE: 2, SUSPECTED_DUPLICATE: 3, OVERDUE_POSTING: 4, PENDING_POSTING: 5, MATCHED: 9 };
  const out = rows
    .map((r) => {
      const ev = r.evidence as { eventIds?: string[]; countIds?: string[]; locations?: EvidenceLoc[] };
      const s = sku.get(r.skuId);
      const c = cases.find((x) => x.skuId === r.skuId);
      return {
        id: r.id,
        skuId: r.skuId,
        skuCode: s?.code ?? '',
        skuName: s?.name ?? '',
        skuNameAr: s?.nameAr ?? '',
        bucket: r.status,
        erp: r.erpQty,
        wms: r.wmsQty,
        physical: r.physicalQty,
        erpWmsDelta: r.erpWmsDelta,
        wmsPhysDelta: r.wmsPhysDelta,
        classification: r.classification,
        physicalState: r.physicalState,
        reasons: r.reasons as { code: string; params?: Record<string, string | number> }[],
        pendingDueAt: r.pendingDueAt?.toISOString() ?? null,
        eventCount: ev.eventIds?.length ?? 0,
        locations: (ev.locations ?? []).map((l) => ({ ...l, locationCode: loc.get(l.locationId) ?? '?' })),
        caseId: c?.id ?? null,
        caseNo: c?.caseNo ?? null,
        valueHalalas: s?.unitCostHalalas != null && r.erpWmsDelta != null ? s.unitCostHalalas * Math.abs(r.erpWmsDelta) : null,
      };
    })
    .sort((a, b) => (RANK[a.classification] ?? 8) - (RANK[b.classification] ?? 8) || (b.physicalState === 'MISMATCH' ? 1 : 0) - (a.physicalState === 'MISMATCH' ? 1 : 0) || Math.abs(b.erpWmsDelta ?? 0) - Math.abs(a.erpWmsDelta ?? 0) || a.skuCode.localeCompare(b.skuCode));
  return {
    run: { id: run.id, cutoffAt: run.cutoffAt.toISOString(), createdAt: run.createdAt.toISOString(), totals: run.totals as Record<string, unknown> },
    batches: batches.map((b) => ({ id: b.id, kind: b.kind, fileName: b.fileName, cutoffAt: b.cutoffAt?.toISOString() ?? null, status: b.status })),
    rows: out,
  };
}
export type ReconReport = NonNullable<Awaited<ReturnType<typeof reconReport>>>;

export async function recentBatches(tenantId: string) {
  const b = await db.importBatch.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 20 });
  return b.map((x) => ({ id: x.id, kind: x.kind, fileName: x.fileName, cutoffAt: x.cutoffAt?.toISOString() ?? null, status: x.status, rowCount: x.rowCount, accepted: x.acceptedCount, rejected: x.rejectedCount, createdAt: x.createdAt.toISOString(), simulated: x.fileName.startsWith('SIMULATED_ADAPTER') }));
}
