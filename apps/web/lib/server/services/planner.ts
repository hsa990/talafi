/**
 * Verification planning service: builds the planner input from live order exposure, solves with CP-SAT
 * (intelligence service) or the TypeScript solver as fallback, persists the plan with baseline
 * comparisons, and turns an approved plan into assigned blind-count tasks.
 */
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { conflict, forbidden, invalid, notFound } from '../errors';
import type { Actor } from '../actor';
import { PLAN_CONTRACT_VERSION, solvePlan, validateResult, type PlanInput, type PlanLine, type PlanResult, type PlanTaskInput, type PlanWorker, type Policy } from '@/lib/domain/planner';
import { ruleScore, ruleReasons } from '@/lib/domain/rules';
import { getExposure } from './exposure';
import { callIntelligence, zPlanResult } from '../intelligence';
import { latestPredictions } from './predict';

export const COUNT_MINS = 4;
export const UPPER_RACK_EXTRA_MINS = 3;
const HORIZON_MINS = 8 * 60;

export interface PlanContext {
  planStartAt: string;
  lineMeta: Record<string, { orderNo: string; lineNo: number; skuCode: string; qty: number; state: string; pickStartAt: string }>;
  taskMeta: Record<string, { skuCode: string; locationCode: string; zone: string; ruleReasons: string[] }>;
  workerMeta: Record<string, { name: string; nameAr: string }>;
  excludedLines: { lineId: string; reason: string }[];
}

export async function buildPlanInput(actor: Actor, opts: { policy: Policy; budgetMins?: number; zone?: string | null }): Promise<{ input: PlanInput; ctx: PlanContext }> {
  const exp = await getExposure(actor);
  if (!exp.available) throw invalid('Run reconciliation before planning verification', undefined, 'NO_RECONCILIATION_RUN');
  const now = actor.now;
  const minsUntil = (d: Date) => Math.floor((d.getTime() - now.getTime()) / 60_000);

  // Workers: today's shifts for floor operators (released count minutes = capacity).
  const shifts = await db.staffShift.findMany({ where: { tenantId: actor.tenantId, shiftStart: { lte: now }, shiftEnd: { gt: now } } });
  const users = await db.user.findMany({ where: { id: { in: shifts.map((s) => s.userId) } } });
  const workers: PlanWorker[] = shifts.map((s) => ({ id: s.userId, shiftMins: Math.min(s.countMinutes, Math.max(0, minsUntil(s.shiftEnd))), qualifications: users.find((u) => u.id === s.userId)?.qualifications ?? [] }));
  const budgetMins = opts.budgetMins ?? workers.reduce((a, w) => a + w.shiftMins, 0);

  const skus = new Map((await db.sku.findMany({ where: { tenantId: actor.tenantId } })).map((s) => [s.id, s]));
  const locs = new Map((await db.location.findMany({ where: { tenantId: actor.tenantId } })).map((l) => [l.id, l]));

  const ctx: PlanContext = { planStartAt: now.toISOString(), lineMeta: {}, taskMeta: {}, workerMeta: {}, excludedLines: [] };
  for (const u of users) ctx.workerMeta[u.id] = { name: u.name, nameAr: u.nameAr };

  const candidates = exp.rows.filter((r) => r.state !== 'STAGED' && r.state !== 'READY_VERIFIED');
  const lines: PlanLine[] = [];
  const positions = new Set<string>();
  for (const r of candidates) {
    const pick = new Date(r.pickStartAt);
    const until = minsUntil(pick);
    if (until > HORIZON_MINS) {
      ctx.excludedLines.push({ lineId: r.lineId, reason: 'PICK_AFTER_SHIFT_HORIZON' });
      continue;
    }
    const req = r.requiredPositions.filter((p) => {
      const loc = locs.get(p.split('|')[1]!);
      return !opts.zone || loc?.zone === opts.zone;
    });
    if (!req.length) {
      ctx.excludedLines.push({ lineId: r.lineId, reason: opts.zone ? 'OUTSIDE_ZONE' : 'NO_KNOWN_POSITION' });
      continue;
    }
    lines.push({ lineId: r.lineId, requiredTaskIds: req, deadlineMin: until <= 0 ? 0 : until, confirmedShort: r.state === 'CONFIRMED_SHORT' });
    req.forEach((p) => positions.add(p));
    ctx.lineMeta[r.lineId] = { orderNo: r.orderNo, lineNo: r.lineNo, skuCode: skus.get(r.skuId)?.code ?? '', qty: r.qty, state: r.state, pickStartAt: r.pickStartAt };
  }

  // Deterministic rule inputs per position.
  const run = await db.reconciliationRun.findFirst({ where: { tenantId: actor.tenantId }, orderBy: { createdAt: 'desc' } });
  const rrows = run ? await db.reconciliationRow.findMany({ where: { tenantId: actor.tenantId, runId: run.id, status: 'SELLABLE' } }) : [];
  const rowBySku = new Map(rrows.map((r) => [r.skuId, r]));
  // Positions with a known record gap but no order demand are candidates too: the largest-gap baseline
  // would count them, and the order-aware policies must show why they skip them (NO_ORDER_LINE_BENEFIT).
  if (run?.wmsBatchId) {
    const gapSkus = rrows.filter((r) => (r.erpWmsDelta ?? 0) !== 0).map((r) => r.skuId);
    const wmsPos = await db.snapshotRow.findMany({ where: { tenantId: actor.tenantId, batchId: run.wmsBatchId, skuId: { in: gapSkus }, status: 'SELLABLE' }, select: { skuId: true, locationId: true } });
    for (const w of wmsPos) {
      if (!w.locationId) continue;
      if (opts.zone && locs.get(w.locationId)?.zone !== opts.zone) continue;
      positions.add(`${w.skuId}|${w.locationId}`);
    }
  }
  const posList = [...positions].sort();
  const counts = await db.physicalCount.findMany({
    where: { tenantId: actor.tenantId, countedAt: { lte: now }, OR: posList.map((p) => ({ skuId: p.split('|')[0]!, locationId: p.split('|')[1]! })) },
    orderBy: { countedAt: 'desc' },
  });
  const preds = await latestPredictions(actor.tenantId);
  const predBy = new Map(preds.rows.map((p) => [`${p.skuId}|${p.locationId}`, p.score]));

  const tasks: PlanTaskInput[] = posList.map((p) => {
    const [skuId, locationId] = p.split('|') as [string, string];
    const loc = locs.get(locationId);
    const row = rowBySku.get(skuId);
    const last = counts.find((c) => c.skuId === skuId && c.locationId === locationId);
    const ri = {
      erpWmsGap: row && row.classification !== 'NON_COMPARABLE' ? (row.erpWmsDelta ?? null) : null,
      daysSinceLastCount: last ? Math.floor((now.getTime() - last.countedAt.getTime()) / 86_400_000) : null,
      lastCountDiscrepant: !!last && last.systemQtyAtCount !== null && last.systemQtyAtCount !== last.observedQty,
      unpostedEvents: row && (row.classification === 'PENDING_POSTING' || row.classification === 'OVERDUE_POSTING') ? 1 : 0,
    };
    const safetyClass = (loc?.safetyClass ?? 'FLOOR') as PlanTaskInput['safetyClass'];
    const hasWindow = loc?.accessFromMin != null && loc?.accessToMin != null;
    const safetyEligible = !!loc && (safetyClass !== 'LIVE_AISLE' || hasWindow);
    ctx.taskMeta[p] = { skuCode: skus.get(skuId)?.code ?? '', locationCode: loc?.code ?? '', zone: loc?.zone ?? '', ruleReasons: ruleReasons(ri) };
    return {
      id: p,
      skuId,
      locationId,
      durationMins: (loc?.travelMins ?? 2) + COUNT_MINS + (safetyClass === 'UPPER_RACK' ? UPPER_RACK_EXTRA_MINS : 0),
      safetyClass,
      requiredQualification: loc?.requiredQualification ?? null,
      accessFromMin: loc?.accessFromMin ?? null,
      accessToMin: loc?.accessToMin ?? null,
      deadlineMin: null,
      mandatory: false,
      safetyEligible,
      safetyNote: !loc ? 'UNKNOWN_LOCATION' : safetyEligible ? null : 'LIVE_AISLE_NO_APPROVED_WINDOW',
      risk: predBy.get(p) ?? null,
      ruleScore: ruleScore(ri),
      knownGap: row?.erpWmsDelta != null ? Math.abs(row.erpWmsDelta) : row?.wmsPhysDelta != null ? Math.abs(row.wmsPhysDelta) : null,
      sortKey: `${loc?.code ?? ''}|${skus.get(skuId)?.code ?? ''}`,
    };
  });

  if (opts.policy === 'ML_ENHANCED' && !preds.rows.length) throw invalid('No model predictions are available. Use the deterministic policy.', undefined, 'PREDICTIONS_UNAVAILABLE');
  return { input: { contractVersion: PLAN_CONTRACT_VERSION, policy: opts.policy, budgetMins, tasks, workers, lines, timeLimitSec: 5 }, ctx };
}

async function solve(input: PlanInput): Promise<{ result: PlanResult; fallback: string | null }> {
  // The largest-gap baseline is a fixed greedy rule (biggest known record gap first), not an optimisation.
  // Sending it to CP-SAT would maximise coverage instead and misrepresent the baseline.
  if (input.policy === 'LARGEST_GAP') return { result: solvePlan(input), fallback: null };
  try {
    const r = (await callIntelligence('/v1/plan', input, zPlanResult, { timeoutMs: 12_000, retries: 0 })) as PlanResult;
    const errs = validateResult(input, r);
    if (errs.length) return { result: solvePlan(input), fallback: `CPSAT_RESULT_REJECTED:${errs[0]}` };
    return { result: r, fallback: null };
  } catch (e) {
    return { result: solvePlan(input), fallback: `INTELLIGENCE_UNAVAILABLE:${(e as Error).message.slice(0, 60)}` };
  }
}

export async function createPlan(actor: Actor, opts: { policy: Policy; budgetMins?: number; zone?: string | null }) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  const { input, ctx } = await buildPlanInput(actor, opts);
  const { result, fallback } = await solve(input);
  // Baselines on identical inputs (same solver family, deterministic TS) for an honest comparison.
  const baseline = solvePlan({ ...input, policy: 'LARGEST_GAP' });
  const errors = validateResult(input, result);
  if (errors.length) throw conflict(`Plan failed validation: ${errors[0]}`, 'PLAN_INVALID');
  const inputsHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const stored = {
    ...result,
    fallback,
    context: ctx,
    comparison: { largestGap: { coveredLines: baseline.coveredLineIds.length, minutesUsed: baseline.minutesUsed, coveredLineIds: baseline.coveredLineIds } },
  };
  return db.$transaction(async (tx) => {
    await tx.verificationPlan.updateMany({ where: { tenantId: actor.tenantId, status: 'DRAFT' }, data: { status: 'SUPERSEDED' } });
    const p = await tx.verificationPlan.create({
      data: {
        tenantId: actor.tenantId,
        policy: input.policy,
        solver: result.solver,
        solverStatus: result.status,
        budgetMins: input.budgetMins,
        inputsHash,
        input: input as unknown as Prisma.InputJsonValue,
        result: stored as unknown as Prisma.InputJsonValue,
        createdById: actor.userId,
        createdAt: actor.now,
      },
    });
    await audit(tx, actor, { entity: 'VerificationPlan', entityId: p.id, action: 'PLAN_PROPOSED', next: { policy: input.policy, solver: result.solver, covered: result.coveredLineIds.length, of: result.totalLines, minutes: result.minutesUsed, fallback }, correlationId: actor.correlationId });
    return p;
  });
}

export async function latestPlan(tenantId: string) {
  return db.verificationPlan.findFirst({ where: { tenantId, status: { in: ['DRAFT', 'APPROVED'] } }, orderBy: { createdAt: 'desc' } });
}

/** Supervisor approval: re-validates and creates assigned blind-count tasks. Proposer cannot approve. */
export async function approvePlan(actor: Actor, planId: string, reason: string | null) {
  if (actor.role !== 'SUPERVISOR') throw forbidden('Only a supervisor can approve a verification plan');
  const p = await db.verificationPlan.findFirst({ where: { id: planId, tenantId: actor.tenantId } });
  if (!p) throw notFound('Plan');
  if (p.status !== 'DRAFT') throw conflict('This plan is no longer a draft', 'INVALID_STATE');
  if (p.createdById === actor.userId) throw forbidden('You cannot approve a plan you proposed');
  const input = p.input as unknown as PlanInput;
  const result = p.result as unknown as PlanResult & { context: PlanContext };
  const errs = validateResult(input, result);
  if (errs.length) throw conflict(`Plan failed re-validation: ${errs[0]}`, 'PLAN_INVALID');
  // Re-check safety and qualification against current master data (could have changed since proposal).
  const locs = new Map((await db.location.findMany({ where: { tenantId: actor.tenantId, id: { in: result.schedule.map((s) => s.taskId.split('|')[1]!) } } })).map((l) => [l.id, l]));
  const users = new Map((await db.user.findMany({ where: { id: { in: result.schedule.map((s) => s.workerId) } } })).map((u) => [u.id, u]));
  for (const s of result.schedule) {
    const loc = locs.get(s.taskId.split('|')[1]!);
    if (!loc) throw conflict('A planned location no longer exists', 'PLAN_STALE');
    if (loc.safetyClass === 'LIVE_AISLE' && (loc.accessFromMin == null || loc.accessToMin == null)) throw conflict(`${loc.code} no longer has an approved access window`, 'PLAN_STALE');
    if (loc.requiredQualification && !users.get(s.workerId)?.qualifications.includes(loc.requiredQualification)) throw conflict(`Assigned operator is not qualified for ${loc.code}`, 'PLAN_STALE');
  }
  const start = new Date(result.context?.planStartAt ?? p.createdAt);
  return db.$transaction(async (tx) => {
    const upd = await tx.verificationPlan.updateMany({ where: { id: p.id, status: 'DRAFT' }, data: { status: 'APPROVED', approvedById: actor.userId, approvedAt: actor.now } });
    if (!upd.count) throw conflict('This plan was changed by someone else', 'STALE_VERSION');
    let created = 0;
    for (const s of result.schedule) {
      const [skuId, locationId] = s.taskId.split('|') as [string, string];
      const open = await tx.countTask.findFirst({ where: { tenantId: actor.tenantId, skuId, locationId, status: { in: ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED'] } } });
      if (open) continue;
      const kase = await tx.exceptionCase.findFirst({ where: { tenantId: actor.tenantId, skuId, state: { notIn: ['RESOLVED', 'PARTIALLY_RESOLVED', 'CANCELLED'] } }, orderBy: { openedAt: 'asc' } });
      const t = await tx.countTask.create({
        data: {
          tenantId: actor.tenantId, planId: p.id, caseId: kase?.id ?? null, skuId, locationId, kind: 'ORDER_VERIFICATION', status: 'ASSIGNED',
          assignedToId: s.workerId, durationMins: s.endMin - s.startMin, scheduledStartMin: s.startMin, dueAt: new Date(start.getTime() + s.endMin * 60_000),
        },
      });
      created++;
      if (kase && (kase.state === 'OPEN' || kase.state === 'TRIAGED')) {
        await tx.exceptionCase.update({ where: { id: kase.id }, data: { state: 'VERIFICATION_ASSIGNED', version: { increment: 1 } } });
        await tx.caseAction.create({ data: { tenantId: actor.tenantId, createdAt: actor.now, caseId: kase.id, actorId: actor.userId, fromState: kase.state, toState: 'VERIFICATION_ASSIGNED', kind: 'COUNT_TASK_ASSIGNED', data: { taskId: t.id, planId: p.id } } });
      }
    }
    await audit(tx, actor, { entity: 'VerificationPlan', entityId: p.id, action: 'PLAN_APPROVED', prev: { status: 'DRAFT' }, next: { status: 'APPROVED', tasksCreated: created }, reason, correlationId: actor.correlationId });
    return { status: 'APPROVED' as const, tasksCreated: created };
  });
}

export async function rejectPlan(actor: Actor, planId: string, reason: string) {
  if (actor.role !== 'SUPERVISOR') throw forbidden();
  if (reason.trim().length < 5) throw invalid('Give a reason', { reason: 'REQUIRED' });
  const p = await db.verificationPlan.findFirst({ where: { id: planId, tenantId: actor.tenantId, status: 'DRAFT' } });
  if (!p) throw notFound('Draft plan');
  await db.$transaction(async (tx) => {
    await tx.verificationPlan.update({ where: { id: p.id }, data: { status: 'REJECTED' } });
    await audit(tx, actor, { entity: 'VerificationPlan', entityId: p.id, action: 'PLAN_REJECTED', reason, correlationId: actor.correlationId });
  });
}

/** Read model for the plan page. */
export async function planView(actor: Actor) {
  if (!['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'].includes(actor.role)) throw forbidden();
  const [p, zones, preds, tasks] = await Promise.all([
    latestPlan(actor.tenantId),
    db.location.findMany({ where: { tenantId: actor.tenantId }, select: { zone: true }, distinct: ['zone'], orderBy: { zone: 'asc' } }),
    db.prediction.findFirst({ where: { tenantId: actor.tenantId }, orderBy: { asOf: 'desc' }, select: { modelVersion: true, asOf: true } }),
    db.countTask.groupBy({ by: ['status'], where: { tenantId: actor.tenantId }, _count: true }),
  ]);
  let plan = null;
  if (p) {
    const people = await db.user.findMany({ where: { id: { in: [p.createdById, p.approvedById].filter((x): x is string => !!x) } }, select: { id: true, name: true, nameAr: true } });
    const by = (id: string | null) => people.find((u) => u.id === id) ?? null;
    const result = p.result as unknown as PlanResult & { fallback: string | null; context: PlanContext; comparison: { largestGap: { coveredLines: number; minutesUsed: number } } };
    plan = {
      id: p.id,
      status: p.status,
      policy: p.policy,
      solver: p.solver,
      solverStatus: p.solverStatus,
      budgetMins: p.budgetMins,
      createdAt: p.createdAt.toISOString(),
      approvedAt: p.approvedAt?.toISOString() ?? null,
      createdBy: by(p.createdById),
      approvedBy: by(p.approvedById),
      isMine: p.createdById === actor.userId,
      result,
      workers: (p.input as unknown as PlanInput).workers.map((w) => ({ id: w.id, shiftMins: w.shiftMins, qualifications: w.qualifications })),
      taskMins: Object.fromEntries((p.input as unknown as PlanInput).tasks.map((t) => [t.id, t.durationMins])),
    };
  }
  return { plan, zones: zones.map((z) => z.zone).filter(Boolean), predictions: preds ? { model: preds.modelVersion, at: preds.asOf.toISOString() } : null, taskCounts: Object.fromEntries(tasks.map((t) => [t.status, t._count])) as Record<string, number> };
}
export type PlanView = Awaited<ReturnType<typeof planView>>;
