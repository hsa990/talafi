/**
 * Reporting KPIs. Each KPI carries its method and denominator (n). A KPI with no data is null (shown as
 * "not measured"), never zero. Money stays integer halalas (BigInt -> string for transport).
 */
import { db } from '../db';
import type { Actor } from '../actor';
import { forbidden } from '../errors';
import { getExposure } from './exposure';
import { latestRun } from './recon';

export async function insights(actor: Actor) {
  if (actor.role === 'FLOOR_OPERATOR') throw forbidden();
  const client = actor.role === 'CLIENT_VIEWER';
  const exp = await getExposure(actor);
  const run = await latestRun(actor.tenantId);
  const [rows, counts, cases, outcomes, monthly] = await Promise.all([
    run && !client ? db.reconciliationRow.findMany({ where: { runId: run.id, status: 'SELLABLE' }, select: { classification: true } }) : Promise.resolve([]),
    client ? Promise.resolve([]) : db.physicalCount.findMany({ where: { tenantId: actor.tenantId, systemQtyAtCount: { not: null }, blind: true }, select: { observedQty: true, systemQtyAtCount: true } }),
    db.exceptionCase.findMany({ where: { tenantId: actor.tenantId, ...(client ? { clientId: actor.clientId ?? '00000000-0000-0000-0000-000000000000' } : {}) }, select: { state: true, openedAt: true, resolvedAt: true } }),
    db.dispatchOutcome.findMany({ where: { tenantId: actor.tenantId, ...(client ? { orderLine: { order: { clientId: actor.clientId ?? '' } } } : {}) }, select: { shippedQty: true, shortQty: true } }),
    client ? Promise.resolve([]) : db.monthlyMetric.findMany({ where: { tenantId: actor.tenantId }, orderBy: [{ month: 'asc' }, { rootCause: 'asc' }] }),
  ]);
  const open = cases.filter((c) => !['RESOLVED', 'PARTIALLY_RESOLVED', 'CANCELLED'].includes(c.state));
  const closed = cases.filter((c) => c.resolvedAt);
  const ages = open.map((c) => (actor.now.getTime() - c.openedAt.getTime()) / 3_600_000).sort((a, b) => a - b);
  const byState: Record<string, number> = {};
  for (const c of open) byState[c.state] = (byState[c.state] ?? 0) + 1;
  const matched = rows.filter((r) => r.classification === 'MATCHED').length;
  const accurate = counts.filter((c) => c.observedQty === c.systemQtyAtCount).length;
  return {
    readiness: exp.available ? { atRisk: exp.summary.atRiskLines, lines: exp.summary.lines, confirmedShortUnits: exp.summary.confirmedShortUnits, ready: exp.summary.readyVerifiedLines } : null,
    recordAgreement: rows.length ? { value: matched / rows.length, n: rows.length } : null,
    countAccuracy: counts.length ? { value: accurate / counts.length, n: counts.length } : null,
    cases: { open: open.length, resolved: closed.length, byState, medianAgeHours: ages.length ? ages[Math.floor(ages.length / 2)]! : null },
    fillRate: outcomes.length ? { value: outcomes.reduce((a, o) => a + o.shippedQty, 0) / Math.max(1, outcomes.reduce((a, o) => a + o.shippedQty + o.shortQty, 0)), n: outcomes.length } : null,
    monthly: monthly.map((m) => ({ month: m.month, rootCause: m.rootCause, causeStatus: m.causeStatus, oversoldLines: m.oversoldLines, adjustmentCount: m.adjustmentCount, adjustmentGrossHalalas: m.adjustmentGrossHalalas === null ? null : m.adjustmentGrossHalalas.toString() })),
  };
}
export type Insights = Awaited<ReturnType<typeof insights>>;
