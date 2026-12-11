import { db } from '../db';
import type { Actor } from '../actor';
import { getExposure } from './exposure';
import { latestRun } from './recon';
import { listCases } from './cases';
import { latestPlan } from './planner';

export async function controlTower(actor: Actor) {
  const [exp, run, cases, plan, reports, tasks, skus, agentRun] = await Promise.all([
    getExposure(actor),
    latestRun(actor.tenantId),
    listCases(actor, { state: 'open' }),
    latestPlan(actor.tenantId),
    db.fieldReport.findMany({ where: { tenantId: actor.tenantId, status: { in: ['QUARANTINED', 'PENDING_INSPECTION'] } }, orderBy: { createdAt: 'desc' } }),
    db.countTask.groupBy({ by: ['status'], where: { tenantId: actor.tenantId, createdAt: { gte: new Date(actor.now.getTime() - 24 * 3_600_000) } }, _count: true }),
    db.sku.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, name: true, nameAr: true } }),
    db.agentRun.findFirst({ where: { tenantId: actor.tenantId }, orderBy: { startedAt: 'desc' }, select: { id: true, status: true, outcome: true } }),
  ]);
  const skuBy = new Map(skus.map((s) => [s.id, s]));
  const rows = run ? await db.reconciliationRow.findMany({ where: { runId: run.id, status: 'SELLABLE' } }) : [];
  const atRisk = exp.rows
    .filter((r) => ['CONFIRMED_SHORT', 'PICK_LOCATION_SHORT', 'POSSIBLE_EXPOSURE', 'UNKNOWN'].includes(r.state))
    .sort((a, b) => a.pickStartAt.localeCompare(b.pickStartAt) || b.shortQty - a.shortQty)
    .map((r) => {
      const rr = rows.find((x) => x.skuId === r.skuId);
      return { ...r, skuCode: skuBy.get(r.skuId)?.code ?? '', skuName: skuBy.get(r.skuId)?.name ?? '', skuNameAr: skuBy.get(r.skuId)?.nameAr ?? '', erp: rr?.erpQty ?? null, wms: rr?.wmsQty ?? null, shelf: rr?.physicalQty ?? null, physicalState: rr?.physicalState ?? null };
    });
  const planResult = plan?.result as { coveredLineIds?: string[]; totalLines?: number; minutesUsed?: number; schedule?: unknown[] } | undefined;
  return {
    now: actor.now.toISOString(),
    run: run && { id: run.id, cutoffAt: run.cutoffAt.toISOString(), totals: run.totals as { rows: number; byClass: Record<string, number>; byPhysical: Record<string, number>; mismatchedRows: number; grossAbsErpWmsDelta: number } },
    exposure: { available: exp.available, summary: exp.summary, atRisk },
    cases: { open: cases.length, awaitingApproval: cases.filter((c) => c.state === 'AWAITING_APPROVAL').length, oldest: cases.slice(0, 6) },
    plan: plan && { id: plan.id, status: plan.status, policy: plan.policy, solver: plan.solver, covered: planResult?.coveredLineIds?.length ?? 0, total: planResult?.totalLines ?? 0, minutes: planResult?.minutesUsed ?? 0, budget: plan.budgetMins, tasks: planResult?.schedule?.length ?? 0, createdAt: plan.createdAt.toISOString() },
    agent: agentRun && (() => {
      const o = agentRun.outcome as { staticLines?: number; linesInScope?: number; choice?: string; topUp?: { protectedLines: number } | null; replan?: { protectedLines: number } | null } | null;
      const chosen = o?.choice === 'REPLAN' ? o.replan : o?.choice === 'TOP_UP' ? o.topUp : null;
      return { id: agentRun.id, status: agentRun.status, staticLines: o?.staticLines ?? null, protectedLines: chosen?.protectedLines ?? null, linesInScope: o?.linesInScope ?? null, choice: o?.choice ?? null };
    })(),
    tasks: Object.fromEntries(tasks.map((t) => [t.status, t._count])) as Record<string, number>,
    reports: reports.map((r) => ({ id: r.id, kind: r.kind, status: r.status, quantity: r.quantity, skuCode: skuBy.get(r.skuId)?.code ?? '', createdAt: r.createdAt.toISOString(), sourceAck: !!r.sourceAckAt })),
  };
}
export type ControlTowerData = Awaited<ReturnType<typeof controlTower>>;
