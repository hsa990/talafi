/**
 * Presentation walkthrough (Scene 04): drives the REAL services on the isolated synthetic demo tenant, one
 * step at a time, as the named demo people who would do each step (controller proposes, supervisor
 * approves, operator counts). Nothing here computes a result of its own: predictions, exposure, the plan,
 * the count, reconciliation, hypotheses and the case workflow all come from the same services the app uses.
 *
 * Guard rails
 * - Only when DEMO_MODE=true, only for a signed-in demo session, only on a demo tenant.
 * - Segregation holds: the plan and the correction are proposed by the controller and approved by the
 *   supervisor (different users), so the services' own checks still apply.
 * - The simulated operator's observation is read from the synthetic world's latent truth AFTER the plan is
 *   approved. The prediction engine never sees it (it scored the position from records and history first).
 * - No source writes: the approved correction becomes an exported instruction; the ERP/WMS are not touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Role } from '@prisma/client';
import { db } from '../db';
import { AppError } from '../errors';
import type { Actor } from '../actor';
import { businessNow } from '../clock';
import { audit } from '../audit';
import { predictView } from './predict';
import { getExposure } from './exposure';
import { createPlan, approvePlan } from './planner';
import { startTask, submitCount, SAFETY_CHECKS } from './field';
import { latestRun, traceForSku } from './recon';
import { caseDetail, transitionCase, proposeCorrection, decideOrderLine } from './cases';
import type { PlanResult } from '@/lib/domain/planner';

export const WALK_SKU = 'SKU-70022';
export const WALK_STEPS = ['risk', 'plan', 'count', 'investigate', 'correct'] as const;
export type WalkStep = (typeof WALK_STEPS)[number];

const ROOT = path.resolve(process.cwd(), '..', '..');

async function demoContext(sessionTenantId: string) {
  if (process.env.DEMO_MODE !== 'true') throw new AppError('DEMO_DISABLED', 'The walkthrough runs only in demo mode', 404);
  const tenant = await db.tenant.findFirst({ where: { id: sessionTenantId, isDemo: true } });
  if (!tenant) throw new AppError('FORBIDDEN', 'The walkthrough runs only on the synthetic demo tenant', 403);
  const ms = await db.membership.findMany({ where: { tenantId: tenant.id, user: { isDemo: true } }, include: { user: true } });
  const person = (key: string) => {
    const m = ms.find((x) => x.user.email.startsWith(key + '@'));
    if (!m) throw new AppError('DEMO_NOT_SEEDED', `Demo user ${key} missing. Run npm run demo:reset.`, 503);
    return m;
  };
  const now = businessNow(tenant);
  const actor = (key: string, correlationId: string): Actor => {
    const m = person(key);
    return { tenantId: tenant.id, userId: m.userId, role: m.role as Role, siteId: m.siteId, clientId: null, now, correlationId };
  };
  const sku = await db.sku.findFirst({ where: { tenantId: tenant.id, code: WALK_SKU } });
  if (!sku) throw new AppError('DEMO_NOT_SEEDED', 'Demo SKU missing. Run npm run demo:reset.', 503);
  const nameOf = (key: string) => ({ en: person(key).user.name, ar: person(key).user.nameAr });
  return { tenant, actor, person, sku, now, nameOf };
}
type Ctx = Awaited<ReturnType<typeof demoContext>>;

/** Exposure rows for the walkthrough SKU, in pick order, with nothing but what the app shows a controller. */
async function skuLines(ctx: Ctx, correlationId: string) {
  const ex = await getExposure(ctx.actor('controller', correlationId));
  const orders = await db.order.findMany({ where: { tenantId: ctx.tenant.id }, select: { id: true, orderNo: true } });
  const no = new Map(orders.map((o) => [o.id, o.orderNo]));
  return ex.rows
    .filter((r) => r.skuId === ctx.sku.id)
    .map((r) => ({ lineId: r.lineId, orderNo: r.orderNo ?? no.get(r.orderId) ?? '', qty: r.qty, pickStartAt: r.pickStartAt, deadline: r.deadline, state: r.state, shortQty: r.shortQty, cumulativeDemand: r.cumulativeDemand, reasons: r.reasons }));
}

/** Where the walkthrough stands, derived from the database (so a page reload or a second window agrees). */
export async function walkthroughState(sessionTenantId: string) {
  const ctx = await demoContext(sessionTenantId);
  const loc = await walkLocation(ctx);
  const [plan, count, kase] = await Promise.all([
    db.verificationPlan.findFirst({ where: { tenantId: ctx.tenant.id, status: { in: ['DRAFT', 'APPROVED'] } }, orderBy: { createdAt: 'desc' } }),
    db.physicalCount.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, locationId: loc.id, blind: true }, orderBy: { countedAt: 'desc' } }),
    db.exceptionCase.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id }, orderBy: { openedAt: 'desc' } }),
  ]);
  const done: WalkStep[] = ['risk'];
  if (plan) done.push('plan');
  if (count) done.push('count');
  if (kase && kase.state !== 'EVIDENCE_RECEIVED' && kase.state !== 'OPEN') done.push('investigate');
  if (kase && ['AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'ACK_RECEIVED', 'REVERIFIED', 'RESOLVED', 'PARTIALLY_RESOLVED'].includes(kase.state) && kase.state !== 'AWAITING_APPROVAL') done.push('correct');
  const fresh = !plan && !count;
  return { sku: WALK_SKU, location: loc.code, done, fresh, businessNow: ctx.now.toISOString() };
}

async function walkLocation(ctx: Ctx) {
  const pos = await db.snapshotRow.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, locationId: { not: null } }, orderBy: { quantity: 'desc' } });
  const loc = pos?.locationId ? await db.location.findUnique({ where: { id: pos.locationId } }) : null;
  if (!loc) throw new AppError('DEMO_NOT_SEEDED', 'Demo location missing. Run npm run demo:reset.', 503);
  return loc;
}

/** The synthetic world's latent shelf quantity, read only for the simulated operator's observation. */
function simulatedShelf(sku: string, location: string): number {
  const file = path.join(ROOT, 'fixtures', 'demo', 'hidden_truth.json');
  const json = JSON.parse(fs.readFileSync(file, 'utf8')) as { positions: { sku: string; location: string; true: number }[] };
  const p = json.positions.find((x) => x.sku === sku && x.location === location);
  if (!p) throw new AppError('DEMO_NOT_SEEDED', 'No synthetic shelf truth for the walkthrough position', 503);
  return p.true;
}

export async function runWalkStep(sessionTenantId: string, step: WalkStep, correlationId: string) {
  const ctx = await demoContext(sessionTenantId);
  const t0 = Date.now();
  const loc = await walkLocation(ctx);
  const posKey = `${ctx.sku.id}|${loc.id}`;
  const result = await (async () => {
    switch (step) {
      // 1–3: model output, drivers and limitations, the order lines that depend on this stock. Read-only.
      case 'risk': {
        const pv = await predictView(ctx.actor('controller', correlationId));
        const row = pv.rows.find((r) => r.skuCode === WALK_SKU && r.locationCode === loc.code) ?? null;
        const metrics = (pv.model?.metrics ?? {}) as { test?: { pr_auc?: number; baseline_pr_auc?: number; rule_pr_auc?: number; n?: number; positives?: number } };
        const lr = await latestRun(ctx.tenant.id);
        const recon = lr ? await db.reconciliationRow.findFirst({ where: { runId: lr.id, skuId: ctx.sku.id, status: 'SELLABLE' } }) : null;
        return {
          sku: { code: ctx.sku.code, name: ctx.sku.name, nameAr: ctx.sku.nameAr },
          location: loc.code,
          records: { erp: recon?.erpQty ?? null, wms: recon?.wmsQty ?? null, physical: recon?.physicalQty ?? null, physicalState: recon?.physicalState ?? null, classification: recon?.classification ?? null },
          prediction: row && { rank: row.rank, of: pv.rows.length, score: row.score, calibrated: row.calibrated, ruleScore: row.ruleScore, drivers: row.drivers, band: row.band, issues: row.issues },
          model: pv.model && { version: pv.model.version, algorithm: pv.model.algorithm, trainedAt: pv.model.trainedAt, dataMode: pv.model.dataMode, test: metrics.test ?? null },
          asOf: pv.asOf,
          lines: await skuLines(ctx, correlationId),
        };
      }
      // 4–6: labour budget, the optimiser's plan, the same inputs under largest-gap-first.
      case 'plan': {
        const existing = await db.verificationPlan.findFirst({ where: { tenantId: ctx.tenant.id, status: { in: ['DRAFT', 'APPROVED'] } }, orderBy: { createdAt: 'desc' } });
        const p = existing ?? (await createPlan(ctx.actor('controller', correlationId), { policy: 'DETERMINISTIC' }));
        const input = p.input as unknown as { budgetMins: number; workers: { id: string; shiftEndMin?: number }[]; tasks: { id: string; durationMins: number; safetyClass: string }[]; lines: unknown[] };
        const res = p.result as unknown as PlanResult & { comparison?: { largestGap?: { coveredLines: number; minutesUsed: number } }; fallback?: string | null };
        const slot = res.schedule.find((s) => s.taskId === posKey) ?? null;
        const users = await db.user.findMany({ where: { id: { in: input.workers.map((w) => w.id) } }, select: { id: true, name: true, nameAr: true, qualifications: true } });
        const worker = slot ? users.find((u) => u.id === slot.workerId) : null;
        return {
          planId: p.id,
          reused: !!existing,
          policy: p.policy,
          solver: res.solver,
          status: res.status,
          fallback: res.fallback ?? null,
          budgetMins: input.budgetMins,
          minutesUsed: res.minutesUsed,
          workers: users.map((u) => ({ name: u.name, nameAr: u.nameAr, qualifications: u.qualifications })),
          candidatePositions: input.tasks.length,
          tasksChosen: res.schedule.length,
          omitted: res.omitted.reduce<Record<string, number>>((a, o) => ((a[o.reason] = (a[o.reason] ?? 0) + 1), a), {}),
          coveredLines: res.coveredLineIds.length,
          totalLines: res.totalLines,
          baseline: { policy: 'LARGEST_GAP', coveredLines: res.comparison?.largestGap?.coveredLines ?? null, minutesUsed: res.comparison?.largestGap?.minutesUsed ?? null },
          walkTask: slot && { location: loc.code, startMin: slot.startMin, minutes: input.tasks.find((t) => t.id === posKey)?.durationMins ?? null, safetyClass: input.tasks.find((t) => t.id === posKey)?.safetyClass ?? null, worker: worker && { name: worker.name, nameAr: worker.nameAr } },
        };
      }
      // 7–8: supervisor approves (creates blind-count tasks); the operator counts the walkthrough position.
      case 'count': {
        const plan = await db.verificationPlan.findFirst({ where: { tenantId: ctx.tenant.id, status: { in: ['DRAFT', 'APPROVED'] } }, orderBy: { createdAt: 'desc' } });
        if (!plan) throw new AppError('WALK_ORDER', 'Run the plan step first', 409);
        if (plan.status === 'DRAFT') await approvePlan(ctx.actor('supervisor', correlationId), plan.id, 'Morning plan reviewed in the presentation walkthrough');
        let task = await db.countTask.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, locationId: loc.id }, orderBy: { createdAt: 'desc' } });
        if (!task) throw new AppError('WALK_NOT_PLANNED', `The approved plan did not include ${WALK_SKU} at ${loc.code}`, 409);
        const opUser = await db.user.findUnique({ where: { id: task.assignedToId! } });
        const opKey = opUser!.email.split('@')[0]!;
        let observed: number | null = null;
        if (task.status === 'ASSIGNED' || task.status === 'IN_PROGRESS') {
          const op = ctx.actor(opKey, correlationId);
          if (task.status === 'ASSIGNED') await startTask(op, task.id, task.version);
          task = (await db.countTask.findUnique({ where: { id: task.id } }))!;
          observed = simulatedShelf(WALK_SKU, loc.code);
          await submitCount(op, task.id, { observedQty: observed, uom: ctx.sku.baseUom, idempotencyKey: `walkthrough-${task.id}`, checks: SAFETY_CHECKS[loc.safetyClass] ?? SAFETY_CHECKS.FLOOR!, version: task.version });
        }
        const count = await db.physicalCount.findFirst({ where: { tenantId: ctx.tenant.id, taskId: task.id }, orderBy: { countedAt: 'desc' } });
        const recordedAtCount = count?.systemQtyAtCount ?? null;
        return {
          operator: { name: opUser!.name, nameAr: opUser!.nameAr },
          supervisor: ctx.nameOf('supervisor'),
          location: loc.code,
          safetyChecks: count?.safetyChecks ?? [],
          blind: true,
          observed: count?.observedQty ?? observed,
          recorded: recordedAtCount,
          difference: count && recordedAtCount !== null ? count.observedQty - recordedAtCount : null,
          countedAt: count?.countedAt.toISOString() ?? null,
          lines: await skuLines(ctx, correlationId),
        };
      }
      // 9: reconcile with the new evidence, then the deterministic evidence checks for this SKU.
      case 'investigate': {
        const ctrl = ctx.actor('controller', correlationId);
        let kase = await db.exceptionCase.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, state: { notIn: ['RESOLVED', 'CANCELLED'] } }, orderBy: { openedAt: 'desc' } });
        if (!kase) throw new AppError('WALK_ORDER', 'Run the count step first', 409);
        const trace = await traceForSku(ctrl, ctx.sku.id);
        if (kase.state === 'EVIDENCE_RECEIVED' || kase.state === 'OPEN' || kase.state === 'TRIAGED') {
          if (kase.state === 'OPEN') await transitionCase(ctrl, kase.id, 'TRIAGED', kase.version, null);
          kase = (await db.exceptionCase.findUnique({ where: { id: kase.id } }))!;
          await transitionCase(ctrl, kase.id, 'INVESTIGATION', kase.version, null);
          // Record the evidence checks on the case so the investigation page shows the same ranking.
          await db.$transaction(async (tx) => {
            await tx.rootCauseHypothesis.deleteMany({ where: { caseId: kase!.id } });
            await tx.rootCauseHypothesis.createMany({ data: trace.hypotheses.map((h) => ({ tenantId: ctx.tenant.id, caseId: kase!.id, code: h.code, status: h.code === 'UNEXPLAINED' ? 'UNKNOWN' : 'SUSPECTED', score: h.score, evidence: h.evidence, missingInfo: h.missingInfo })) });
            await tx.exceptionCase.update({ where: { id: kase!.id }, data: { rootCauseCode: trace.hypotheses[0]?.code ?? null, rootCauseStatus: trace.hypotheses.length && trace.hypotheses[0]!.code !== 'UNEXPLAINED' ? 'SUSPECTED' : 'UNKNOWN' } });
            await audit(tx, ctrl, { entity: 'ExceptionCase', entityId: kase!.id, action: 'HYPOTHESES_REFRESHED', next: { codes: trace.hypotheses.map((h) => h.code), basis: 'EVIDENCE_AT_COUNT_TIME' }, correlationId });
          });
          kase = (await db.exceptionCase.findUnique({ where: { id: kase.id } }))!;
        }
        const d = await caseDetail(ctrl, kase.id);
        return {
          caseId: kase.id,
          caseNo: kase.caseNo,
          state: kase.state,
          basis: 'EVIDENCE_AT_COUNT_TIME',
          eventsConsidered: trace.eventsConsidered,
          row: trace.row,
          hypotheses: d.hypotheses.map((h) => ({ code: h.code, status: h.status, score: h.score, missingInfo: h.missingInfo, evidence: h.evidence })),
          checks: trace.checks,
          lines: await skuLines(ctx, correlationId),
        };
      }
      // 10–11: correction proposed by the controller, approved by the supervisor (instruction only), the
      // remaining short line decided by the supervisor, then exposure again.
      case 'correct': {
        const ctrl = ctx.actor('controller', correlationId);
        const sup = ctx.actor('supervisor', correlationId);
        let kase = await db.exceptionCase.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, state: { notIn: ['RESOLVED', 'CANCELLED'] } }, orderBy: { openedAt: 'desc' } });
        if (!kase || ['OPEN', 'TRIAGED', 'EVIDENCE_RECEIVED', 'VERIFICATION_ASSIGNED'].includes(kase.state)) throw new AppError('WALK_ORDER', 'Run the investigation step first', 409);
        const count = await db.physicalCount.findFirst({ where: { tenantId: ctx.tenant.id, skuId: ctx.sku.id, locationId: loc.id, blind: true }, orderBy: { countedAt: 'desc' } });
        const delta = count && count.systemQtyAtCount !== null ? count.observedQty - count.systemQtyAtCount : 0;
        if (kase.state === 'INVESTIGATION' && delta !== 0) {
          await proposeCorrection(ctrl, kase.id, { source: 'WMS', locationCode: loc.code, deltaQty: delta, reason: `Blind count at ${loc.code} found ${count!.observedQty}; WMS shows ${count!.systemQtyAtCount}` , version: kase.version });
          kase = (await db.exceptionCase.findUnique({ where: { id: kase.id } }))!;
        }
        if (kase.state === 'CORRECTION_PROPOSED') {
          await transitionCase(ctrl, kase.id, 'AWAITING_APPROVAL', kase.version, null);
          kase = (await db.exceptionCase.findUnique({ where: { id: kase.id } }))!;
        }
        if (kase.state === 'AWAITING_APPROVAL') {
          await transitionCase(sup, kase.id, 'SOURCE_ACTION_PENDING', kase.version, 'Blind count evidence reviewed; correction instruction approved');
          kase = (await db.exceptionCase.findUnique({ where: { id: kase.id } }))!;
        }
        // Decide each line the verified stock cannot cover. Correcting a record never creates stock.
        const before = await skuLines(ctx, correlationId);
        const decisions: { orderNo: string; decision: string; shortQty: number }[] = [];
        for (const l of before.filter((x) => x.state === 'CONFIRMED_SHORT' || x.state === 'PICK_LOCATION_SHORT')) {
          const already = await db.orderDecision.findFirst({ where: { tenantId: ctx.tenant.id, orderLineId: l.lineId } });
          if (!already) await decideOrderLine(sup, l.lineId, { decision: 'CLIENT_DECISION_REQUIRED', reason: `Verified stock covers the earlier lines; ${l.shortQty} unit(s) short. Ask the client: ship partial or wait.` });
          decisions.push({ orderNo: l.orderNo, decision: 'CLIENT_DECISION_REQUIRED', shortQty: l.shortQty });
        }
        const proposals = await db.correctionProposal.findMany({ where: { caseId: kase.id }, orderBy: { createdAt: 'asc' } });
        const users = await db.user.findMany({ where: { id: { in: proposals.flatMap((p) => [p.proposedById, p.approvedById].filter(Boolean) as string[]) } }, select: { id: true, name: true, nameAr: true } });
        const who = (id: string | null) => (id ? users.find((u) => u.id === id) ?? null : null);
        const lines = await skuLines(ctx, correlationId);
        return {
          caseNo: kase.caseNo,
          state: kase.state,
          proposals: proposals.map((p) => ({ source: p.source, deltaQty: p.deltaQty, status: p.status, proposedBy: who(p.proposedById), approvedBy: who(p.approvedById) })),
          sourceWrites: 0,
          decisions,
          lines,
          outcome: {
            ready: lines.filter((l) => l.state === 'READY_VERIFIED').length,
            short: lines.filter((l) => l.state === 'CONFIRMED_SHORT' || l.state === 'PICK_LOCATION_SHORT').length,
            shortUnits: lines.reduce((s, l) => s + (l.state === 'CONFIRMED_SHORT' || l.state === 'PICK_LOCATION_SHORT' ? l.shortQty : 0), 0),
            fulfilmentConfirmed: false,
          },
        };
      }
    }
  })();
  return { step, ms: Date.now() - t0, businessNow: ctx.now.toISOString(), result };
}
