import { db } from '../db';
import type { Actor } from '../actor';
import { computeExposure, exposureSummary, type ExpLine, type LineExposure, type SkuStock } from '@/lib/domain/exposure';
import { latestRun } from './recon';

/** Fresh verified quantity per location: latest count within the staleness window, rolled forward
 *  through imported WMS events after it at that location. Older counts are not verification. */
export async function verifiedStock(tenantId: string, now: Date, staleHours: number) {
  const since = new Date(now.getTime() - staleHours * 3600_000);
  const counts = await db.physicalCount.findMany({ where: { tenantId, countedAt: { gte: since, lte: now } }, orderBy: { countedAt: 'asc' } });
  const latest = new Map<string, (typeof counts)[number]>();
  for (const c of counts) latest.set(`${c.skuId}|${c.locationId}`, c);
  const out = new Map<string, { qty: number; countId: string; countedAt: Date }>();
  for (const [k, c] of latest) {
    const ev = await db.inventoryEvent.aggregate({ where: { tenantId, source: 'WMS', skuId: c.skuId, locationId: c.locationId, effectiveAt: { gt: c.countedAt, lte: now } }, _sum: { quantity: true } });
    out.set(k, { qty: c.observedQty + (ev._sum.quantity ?? 0), countId: c.id, countedAt: c.countedAt });
  }
  return out;
}

export async function getExposure(actor: Pick<Actor, 'tenantId' | 'now' | 'clientId'>) {
  const run = await latestRun(actor.tenantId);
  const site = await db.site.findFirst({ where: { tenantId: actor.tenantId } });
  const lines = await db.orderLine.findMany({
    where: { tenantId: actor.tenantId, status: { notIn: ['SHIPPED', 'CANCELLED'] }, ...(actor.clientId ? { order: { clientId: actor.clientId } } : {}) },
    include: { order: true, allocations: true },
  });
  if (!run || !site) return { available: false as const, reason: !run ? 'NO_RECONCILIATION_RUN' : 'NO_SITE', rows: [] as LineExposure[], summary: exposureSummary([]), runId: null };
  const rows = await db.reconciliationRow.findMany({ where: { tenantId: actor.tenantId, runId: run.id, status: 'SELLABLE' } });
  const wmsRows = run.wmsBatchId ? await db.snapshotRow.findMany({ where: { tenantId: actor.tenantId, batchId: run.wmsBatchId, status: { in: ['SELLABLE', 'RESERVED'] } } }) : [];
  const verified = await verifiedStock(actor.tenantId, actor.now, site.physicalStaleHours);
  const stock = new Map<string, SkuStock>();
  for (const r of rows) {
    const byLoc: Record<string, number> = {};
    for (const w of wmsRows) if (w.skuId === r.skuId && w.locationId) byLoc[w.locationId] = (byLoc[w.locationId] ?? 0) + w.quantity;
    const ver: Record<string, number> = {};
    for (const [k, v] of verified) {
      const [sku, loc] = k.split('|') as [string, string];
      if (sku === r.skuId) ver[loc] = v.qty;
    }
    // a verified location outside WMS scope (found stock) still counts as verified evidence for that SKU
    for (const loc of Object.keys(ver)) if (!(loc in byLoc)) byLoc[loc] = 0;
    stock.set(r.skuId, {
      skuId: r.skuId,
      erpSellable: r.erpQty,
      wmsSellable: r.wmsQty,
      wmsByLocation: byLoc,
      verifiedByLocation: ver,
      comparable: r.classification !== 'NON_COMPARABLE' && r.erpQty !== null && r.wmsQty !== null,
    });
  }
  const exp: ExpLine[] = lines.map((l) => ({
    lineId: l.id,
    orderId: l.orderId,
    orderNo: l.order.orderNo,
    lineNo: l.lineNo,
    skuId: l.skuId,
    qty: l.quantity,
    status: l.status,
    deadline: l.order.dispatchDeadline,
    authorizedAt: l.order.authorizedAt,
    pickStartAt: l.order.pickStartAt,
    allocations: l.allocations.filter((a) => a.status !== 'RELEASED').map((a) => ({ locationId: a.locationId, qty: a.quantity })),
  }));
  const out = computeExposure(exp, stock);
  return { available: true as const, reason: null, rows: out, summary: exposureSummary(out), runId: run.id, verified };
}
