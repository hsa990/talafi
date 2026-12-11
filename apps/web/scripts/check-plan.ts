import { randomUUID } from 'node:crypto';
import { db } from '../lib/server/db';
import { createPlan } from '../lib/server/services/planner';
async function main() {
  const t = await db.tenant.findFirstOrThrow({ where: { isDemo: true } });
  const site = await db.site.findFirstOrThrow({ where: { tenantId: t.id } });
  const ctrl = await db.user.findFirstOrThrow({ where: { email: 'controller@demo.talafi.local' } });
  const a = { tenantId: t.id, userId: ctrl.id, role: 'INVENTORY_CONTROLLER' as const, siteId: site.id, clientId: null, now: new Date('2026-12-11T05:00:00Z'), correlationId: randomUUID() };
  for (const [policy, budget, zone] of [['DETERMINISTIC', 12, 'M'], ['DETERMINISTIC', undefined, null], ['ML_ENHANCED', undefined, null]] as const) {
    const p = await createPlan(a, { policy, budgetMins: budget, zone });
    const r = p.result as any;
    console.log(`\n== ${policy} budget=${p.budgetMins} zone=${zone} solver=${p.solver} ${p.solverStatus} fallback=${r.fallback} covered ${r.coveredLineIds.length}/${r.totalLines} mins ${r.minutesUsed} | largestGap ${r.comparison.largestGap.coveredLines} lines ${r.comparison.largestGap.minutesUsed} mins`);
    for (const s of r.schedule) console.log('  ', s.taskId.split('|').map((x: string) => 0).length && r.context.taskMeta[s.taskId].skuCode, r.context.taskMeta[s.taskId].locationCode, r.context.workerMeta[s.workerId]?.name, s.startMin, '-', s.endMin, 'lines', s.linesServed.length);
    const om = new Map<string, number>(); r.omitted.forEach((o: any) => om.set(o.reason, (om.get(o.reason) ?? 0) + 1)); console.log('   omitted', [...om]);
    for (const o of r.omitted.filter((o: any) => o.reason === 'SAFETY_INELIGIBLE' || o.reason === 'NO_QUALIFIED_WORKER')) console.log('   ', r.context.taskMeta[o.taskId].skuCode, r.context.taskMeta[o.taskId].locationCode, o.reason, o.detail);
    console.log('   notes', r.notes, 'excluded', r.context.excludedLines.length);
  }
}
main().finally(() => db.$disconnect());
