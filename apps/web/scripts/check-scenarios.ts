/** Prints scenario state of the demo tenant vs fixtures/demo/manifest.json (dev diagnostic). */
import { db } from '../lib/server/db';
import { getExposure } from '../lib/server/services/exposure';
async function main() {
  const t = await db.tenant.findFirstOrThrow({ where: { isDemo: true } });
  const site = await db.site.findFirstOrThrow({ where: { tenantId: t.id } });
  const now = new Date('2026-12-11T05:00:00Z');
  const run = await db.reconciliationRun.findFirstOrThrow({ where: { tenantId: t.id }, orderBy: { createdAt: 'desc' } });
  const skus = new Map((await db.sku.findMany({ where: { tenantId: t.id } })).map((s) => [s.id, s.code]));
  const rows = await db.reconciliationRow.findMany({ where: { runId: run.id } });
  console.log('totals', JSON.stringify(run.totals));
  for (const r of rows.filter((r) => r.classification !== 'MATCHED' || (r.physicalState !== 'NONE' && r.physicalState !== 'MATCHED')).sort((a, b) => skus.get(a.skuId)!.localeCompare(skus.get(b.skuId)!)))
    console.log(skus.get(r.skuId), r.status, 'erp', r.erpQty, 'wms', r.wmsQty, 'phys', r.physicalQty, r.classification, r.physicalState, JSON.stringify(r.reasons).slice(0, 120));
  const exp = await getExposure({ tenantId: t.id, now, clientId: null });
  console.log('exposure summary', JSON.stringify(exp.summary));
  for (const e of exp.rows.filter((e) => e.state !== 'READY_VERIFIED' && e.state !== 'UNVERIFIED')) console.log(' line', e.orderNo, e.lineNo, skus.get(e.skuId), e.qty, e.state, 'short', e.shortQty, e.reasons.join(','));
  const states = new Map<string, number>(); exp.rows.forEach((e) => states.set(e.state, (states.get(e.state) ?? 0) + 1)); console.log('states', [...states]);
  const cases = await db.exceptionCase.findMany({ where: { tenantId: t.id }, orderBy: { caseNo: 'asc' } });
  for (const c of cases) console.log(' case', c.caseNo, c.title, c.state, c.rootCauseCode);
}
main().finally(() => db.$disconnect());
