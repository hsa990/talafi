import { db } from '../db';
import type { Actor } from '../actor';
import { forbidden } from '../errors';
import { getExposure } from './exposure';

export async function ordersView(actor: Actor) {
  if (actor.role === 'FLOOR_OPERATOR') throw forbidden();
  const exp = await getExposure(actor);
  const lineIds = exp.rows.map((r) => r.lineId);
  const [lines, skus, locs, run, users] = await Promise.all([
    db.orderLine.findMany({ where: { tenantId: actor.tenantId, id: { in: lineIds } }, include: { order: true, allocations: true, decisions: { orderBy: { createdAt: 'desc' } }, outcomes: true } }),
    db.sku.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, name: true, nameAr: true } }),
    db.location.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true } }),
    db.reconciliationRun.findFirst({ where: { tenantId: actor.tenantId }, orderBy: { createdAt: 'desc' } }),
    db.user.findMany({ where: { memberships: { some: { tenantId: actor.tenantId } } }, select: { id: true, name: true, nameAr: true } }),
  ]);
  const rr = run ? await db.reconciliationRow.findMany({ where: { runId: run.id, status: 'SELLABLE' } }) : [];
  const sku = new Map(skus.map((s) => [s.id, s]));
  const loc = new Map(locs.map((l) => [l.id, l.code]));
  const lineBy = new Map(lines.map((l) => [l.id, l]));
  const internal = actor.role !== 'CLIENT_VIEWER';
  return {
    available: exp.available,
    summary: exp.summary,
    rows: exp.rows.map((r) => {
      const l = lineBy.get(r.lineId)!;
      const rec = rr.find((x) => x.skuId === r.skuId);
      return {
        ...r,
        skuCode: sku.get(r.skuId)?.code ?? '',
        skuName: sku.get(r.skuId)?.name ?? '',
        skuNameAr: sku.get(r.skuId)?.nameAr ?? '',
        customerRef: l.order.customerRef,
        status: l.status,
        priority: l.order.priority,
        erp: internal ? rec?.erpQty ?? null : null,
        wms: internal ? rec?.wmsQty ?? null : null,
        shelf: internal ? rec?.physicalQty ?? null : null,
        physicalState: rec?.physicalState ?? null,
        allocations: l.allocations.map((a) => ({ id: a.id, locationCode: loc.get(a.locationId) ?? '?', qty: a.quantity, status: a.status })),
        decisions: l.decisions.map((d) => ({ id: d.id, decision: d.decision, reason: d.reason, at: d.createdAt.toISOString(), by: users.find((u) => u.id === d.decidedById) ?? null })),
        outcomes: l.outcomes.map((o) => ({ shipped: o.shippedQty, short: o.shortQty, at: o.recordedAt.toISOString() })),
      };
    }),
  };
}
export type OrdersView = Awaited<ReturnType<typeof ordersView>>;
