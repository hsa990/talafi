/**
 * Shift agent: a deterministic, auditable playbook that reacts to what changed during the shift.
 *
 *   read signals → check source pairing → reconcile → measure exposure
 *   → solve TOP_UP (keep every assigned count) and REPLAN (unstarted counts may move)
 *   → decide → propose a draft plan → stop for a supervisor.
 *
 * It acts as the person who started it, with that person's role: a tool the role may not use is
 * recorded as BLOCKED and the playbook continues where it safely can. No language model is involved;
 * every decision is a stated rule over persisted numbers.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { AppError, conflict, forbidden } from '../errors';
import type { Actor } from '../actor';
import { PLANNER_ROLES } from '../services/planner';
import { asWallClock } from '../clock';
import { TOOLS, type AgentMemory, type AgentTool, type Effect, type PlanOption } from './tools';

/** A re-plan may change assigned counts only when that protects at least this many more order lines. */
export const REPLAN_MIN_GAIN = 1;

type Step = { kind: 'TOOL' | 'DECISION'; tool?: string; effect?: Effect; status: 'OK' | 'BLOCKED' | 'FAILED' | 'SKIPPED'; input?: unknown; output?: unknown; message: string; params?: Record<string, unknown>; durationMs?: number };

class Recorder {
  seq = 0;
  constructor(private actor: Actor, private runId: string) {}
  async add(s: Step) {
    this.seq++;
    await db.agentStep.create({
      data: {
        tenantId: this.actor.tenantId, runId: this.runId, seq: this.seq, kind: s.kind, tool: s.tool ?? null, effect: s.effect ?? null, status: s.status,
        input: (s.input ?? undefined) as Prisma.InputJsonValue | undefined, output: (s.output ?? undefined) as Prisma.InputJsonValue | undefined,
        message: s.message, params: (s.params ?? undefined) as Prisma.InputJsonValue | undefined, durationMs: s.durationMs ?? 0,
      },
    });
  }
  /** Permission check, input validation, execution, output validation, step record, audit. */
  async call<I, O>(tool: AgentTool<I, O>, input: I, mem: AgentMemory, message: (o: O) => [string, Record<string, unknown>?]): Promise<{ ok: true; out: O } | { ok: false; code: string }> {
    const t0 = Date.now();
    if (!tool.roles.includes(this.actor.role)) {
      await this.add({ kind: 'TOOL', tool: tool.name, effect: tool.effect, status: 'BLOCKED', input, message: 'agent.step.blocked', params: { role: this.actor.role } });
      return { ok: false, code: 'FORBIDDEN' };
    }
    try {
      const parsed = tool.input.parse(input);
      const out = tool.output.parse(await tool.run(this.actor, parsed, mem));
      const [msg, params] = message(out);
      await this.add({ kind: 'TOOL', tool: tool.name, effect: tool.effect, status: 'OK', input: parsed, output: out, message: msg, params, durationMs: Date.now() - t0 });
      if (tool.effect !== 'READ') {
        await db.$transaction((tx) => audit(tx, this.actor, { entity: 'AgentRun', entityId: this.runId, action: 'AGENT_TOOL_CALL', next: { tool: tool.name, effect: tool.effect, seq: this.seq }, correlationId: this.actor.correlationId }));
      }
      return { ok: true, out };
    } catch (e) {
      const code = e instanceof AppError ? e.code : 'TOOL_FAILED';
      await this.add({ kind: 'TOOL', tool: tool.name, effect: tool.effect, status: 'FAILED', input, message: 'agent.step.failed', params: { code, detail: (e as Error).message.slice(0, 160) }, durationMs: Date.now() - t0 });
      return { ok: false, code };
    }
  }
  decide(message: string, params?: Record<string, unknown>) {
    return this.add({ kind: 'DECISION', status: 'OK', message, params });
  }
}

/** The decision rule, kept pure so it can be tested and quoted. */
export function chooseOption(staticLines: number, top: PlanOption | null, re: PlanOption | null): { choice: 'NONE' | 'TOP_UP' | 'REPLAN'; reason: string } {
  const best = Math.max(top?.protectedLines ?? 0, re?.protectedLines ?? 0);
  if (!top && !re) return { choice: 'NONE', reason: 'NO_OPTION' };
  if (best <= staticLines) return { choice: 'NONE', reason: 'NO_GAIN' };
  if (re && (!top || re.protectedLines - top.protectedLines >= REPLAN_MIN_GAIN)) return { choice: 'REPLAN', reason: 'REPLAN_PROTECTS_MORE' };
  return { choice: 'TOP_UP', reason: 'TOP_UP_SAME_WITHOUT_CHANGES' };
}

/**
 * One run per tenant at a time. The lock lives in this process, so a double click cannot start two runs.
 * A RUNNING row with no lock held was left by a restart mid-run: it is closed as FAILED (audited) instead of
 * blocking every later run. A multi-instance deployment needs a database lock instead (docs/security.md).
 */
const activeRuns = new Set<string>();

export async function runShiftAgent(actor: Actor) {
  if (!(PLANNER_ROLES as readonly string[]).includes(actor.role)) throw forbidden('Only a controller, supervisor or operations manager can run the shift agent');
  if (activeRuns.has(actor.tenantId)) throw conflict('The shift agent is already running', 'AGENT_BUSY');
  activeRuns.add(actor.tenantId);
  try {
    const orphans = await db.agentRun.findMany({ where: { tenantId: actor.tenantId, status: 'RUNNING' }, select: { id: true } });
    for (const o of orphans) {
      await db.agentRun.update({ where: { id: o.id }, data: { status: 'FAILED', finishedAt: actor.now, outcome: { reason: 'INTERRUPTED' } } });
      await db.$transaction((tx) => audit(tx, actor, { entity: 'AgentRun', entityId: o.id, action: 'AGENT_RUN_FINISHED', next: { status: 'FAILED', reason: 'INTERRUPTED' }, correlationId: actor.correlationId || randomUUID() }));
    }
    return await runLocked(actor);
  } finally {
    activeRuns.delete(actor.tenantId);
  }
}

async function runLocked(actor: Actor) {

  // "Since" = the last agent run, else the last approved plan, else the start of the business day.
  const [lastRun, lastPlan] = await Promise.all([
    db.agentRun.findFirst({ where: { tenantId: actor.tenantId, status: { not: 'RUNNING' } }, orderBy: { startedAt: 'desc' } }),
    db.verificationPlan.findFirst({ where: { tenantId: actor.tenantId, status: 'APPROVED' }, orderBy: { approvedAt: 'desc' } }),
  ]);
  const dayStart = new Date(actor.now); dayStart.setUTCHours(0, 0, 0, 0);
  const since = lastRun?.startedAt ?? lastPlan?.approvedAt ?? dayStart;

  const correlationId = actor.correlationId || randomUUID();
  const run = await db.agentRun.create({ data: { tenantId: actor.tenantId, kind: 'SHIFT_REPLAN', status: 'RUNNING', startedById: actor.userId, startedAt: actor.now, correlationId } });
  await db.$transaction((tx) => audit(tx, actor, { entity: 'AgentRun', entityId: run.id, action: 'AGENT_RUN_STARTED', next: { kind: 'SHIFT_REPLAN', since: since.toISOString() }, correlationId }));
  const rec = new Recorder(actor, run.id);
  const mem: AgentMemory = { since, plans: {} };
  const finish = async (status: string, outcome: Record<string, unknown>, planId: string | null = null) => {
    await db.agentRun.update({ where: { id: run.id }, data: { status, finishedAt: new Date(actor.now.getTime() + 1), outcome: outcome as Prisma.InputJsonValue, planId } });
    await db.$transaction((tx) => audit(tx, actor, { entity: 'AgentRun', entityId: run.id, action: 'AGENT_RUN_FINISHED', next: { status, planId, ...outcome }, correlationId }));
    return { runId: run.id, status, planId, outcome };
  };

  try {
    const sig = await rec.call(TOOLS.readSignals, {}, mem, (o) => ['agent.step.signals', { deferred: o.deferred.length, submitted: o.submitted, mismatches: o.mismatches, imports: o.imports.length, assigned: o.open.assigned, inProgress: o.open.inProgress }]);
    if (!sig.ok) return finish('FAILED', { reason: sig.code });

    const pair = await rec.call(TOOLS.checkSources, {}, mem, (o) => (o.waiting.length ? ['agent.step.pairWaiting', { waiting: o.waiting.join(', ') }] : ['agent.step.paired', { erp: o.erp ?? '—', wms: o.wms ?? '—' }]));
    if (!pair.ok) return finish('FAILED', { reason: pair.code });

    const rc = await rec.call(TOOLS.reconcile, {}, mem, (o) => [o.reused ? 'agent.step.reconReused' : 'agent.step.reconNew', { cases: o.casesOpened }]);
    if (!rc.ok) {
      if (rc.code === 'FORBIDDEN') await rec.decide('agent.decide.useLatestRecon');
      else return finish(rc.code === 'NO_BATCHES' ? 'BLOCKED' : 'FAILED', { reason: rc.code });
    }

    const exp = await rec.call(TOOLS.measureExposure, {}, mem, (o) => ['agent.step.exposure', { atRisk: o.atRiskLines, unverified: o.unverifiedLines, verified: o.readyVerifiedLines }]);
    if (!exp.ok) return finish('BLOCKED', { reason: exp.code });

    const top = await rec.call(TOOLS.solveOption, { mode: 'TOP_UP' as const }, mem, (o) => ['agent.step.optionTopUp', { protected: o.protectedLines, committed: o.coveredByCommitted, added: o.newlyCovered, minutes: o.minutesUsed, budget: o.budgetMins, solver: o.solver }]);
    const re = await rec.call(TOOLS.solveOption, { mode: 'REPLAN' as const }, mem, (o) => ['agent.step.optionReplan', { protected: o.protectedLines, kept: o.changes.kept, moved: o.changes.reassigned, cancelled: o.changes.cancelled, added: o.changes.added, minutes: o.minutesUsed, budget: o.budgetMins, solver: o.solver }]);
    const topO = top.ok ? top.out : null;
    const reO = re.ok ? re.out : null;
    // Baseline: the shift carries on unchanged, so only lines whose counts are already assigned are protected.
    const staticLines = topO?.coveredByCommitted ?? 0;
    const { choice, reason } = chooseOption(staticLines, topO, reO);
    // Which order lines change hands: protected by the chosen option but not by carrying on, and the reverse.
    const lineDiff = (mode: 'TOP_UP' | 'REPLAN') => {
      const p = mem.plans[mode];
      const t = mem.plans.TOP_UP;
      if (!p) return null;
      const base = new Set(t?.ctx.coveredByCommitted ?? []);
      const got = new Set([...(p.ctx.coveredByCommitted ?? []), ...p.result.coveredLineIds]);
      const meta = { ...(t?.ctx.lineMeta ?? {}), ...p.ctx.lineMeta };
      const show = (id: string) => ({ lineId: id, orderNo: meta[id]?.orderNo ?? '', lineNo: meta[id]?.lineNo ?? 0, skuCode: meta[id]?.skuCode ?? '', pickStartAt: meta[id]?.pickStartAt ?? '', state: meta[id]?.state ?? '' });
      const order = (a: { pickStartAt: string; orderNo: string }, b: { pickStartAt: string; orderNo: string }) => a.pickStartAt.localeCompare(b.pickStartAt) || a.orderNo.localeCompare(b.orderNo);
      return { gained: [...got].filter((x) => !base.has(x)).map(show).sort(order), lost: [...base].filter((x) => !got.has(x)).map(show).sort(order) };
    };
    const outcome = { staticLines, linesInScope: topO?.linesInScope ?? reO?.linesInScope ?? 0, topUp: topO, replan: reO, choice, reason, since: since.toISOString() };
    if (choice === 'NONE') {
      await rec.decide(reason === 'NO_OPTION' ? 'agent.decide.noOption' : 'agent.decide.noGain', { static: staticLines });
      return finish(reason === 'NO_OPTION' ? 'FAILED' : 'NO_ACTION', outcome);
    }
    const chosen = (choice === 'REPLAN' ? reO : topO)!;
    const diff = lineDiff(choice);
    Object.assign(outcome, { lines: diff });
    await rec.decide(choice === 'REPLAN' ? 'agent.decide.replan' : 'agent.decide.topUp', { static: staticLines, topUp: topO?.protectedLines ?? 0, replan: reO?.protectedLines ?? 0, gain: chosen.protectedLines - staticLines, cancelled: chosen.changes.cancelled, moved: chosen.changes.reassigned, min: REPLAN_MIN_GAIN, gained: diff?.gained.length ?? 0, lost: diff?.lost.length ?? 0 });

    const prop = await rec.call(TOOLS.proposePlan, { mode: choice, agentRunId: run.id }, mem, () => ['agent.step.proposed', {}]);
    if (!prop.ok) return finish('FAILED', { ...outcome, reason: prop.code });
    await rec.decide('agent.decide.handOff');
    return finish('PROPOSED', outcome, prop.out.planId);
  } catch (e) {
    await rec.decide('agent.step.failed', { code: 'AGENT_ERROR', detail: (e as Error).message.slice(0, 160) }).catch(() => {});
    return finish('FAILED', { reason: 'AGENT_ERROR' });
  }
}

/** Read model for the agent page: latest run with steps, recent runs, live signals and the tool registry. */
export async function agentView(actor: Actor, runId?: string) {
  if (!(PLANNER_ROLES as readonly string[]).includes(actor.role)) throw forbidden();
  const runs = await db.agentRun.findMany({ where: { tenantId: actor.tenantId }, orderBy: { startedAt: 'desc' }, take: 8 });
  const cur = runId ? runs.find((r) => r.id === runId) ?? (await db.agentRun.findFirst({ where: { id: runId, tenantId: actor.tenantId } })) : runs[0];
  const steps = cur ? await db.agentStep.findMany({ where: { runId: cur.id }, orderBy: { seq: 'asc' } }) : [];
  const plan = cur?.planId ? await db.verificationPlan.findFirst({ where: { id: cur.planId, tenantId: actor.tenantId }, select: { id: true, status: true, approvedById: true, approvedAt: true } }) : null;
  const people = await db.user.findMany({ where: { id: { in: [...runs.map((r) => r.startedById), plan?.approvedById].filter((x): x is string => !!x) } }, select: { id: true, name: true, nameAr: true } });
  const person = (id: string | null | undefined) => people.find((p) => p.id === id) ?? null;
  const lastFinished = runs.find((r) => r.status !== 'RUNNING');
  const lastPlan = await db.verificationPlan.findFirst({ where: { tenantId: actor.tenantId, status: 'APPROVED' }, orderBy: { approvedAt: 'desc' }, select: { approvedAt: true } });
  const since = lastFinished?.startedAt ?? lastPlan?.approvedAt ?? null;
  const wall = since ? asWallClock(since, actor.now) : null;
  const pending = wall
    ? await Promise.all([
        db.countTask.count({ where: { tenantId: actor.tenantId, status: 'DEFERRED_SAFETY', updatedAt: { gt: wall } } }),
        db.countTask.count({ where: { tenantId: actor.tenantId, status: 'SUBMITTED', updatedAt: { gt: wall } } }),
        db.importBatch.count({ where: { tenantId: actor.tenantId, createdAt: { gt: wall } } }),
      ])
    : null;
  return {
    run: cur
      ? {
          id: cur.id, status: cur.status, startedAt: cur.startedAt.toISOString(), finishedAt: cur.finishedAt?.toISOString() ?? null, startedBy: person(cur.startedById),
          outcome: cur.outcome as Record<string, unknown> | null, planId: cur.planId,
          plan: plan ? { id: plan.id, status: plan.status, approvedBy: person(plan.approvedById), approvedAt: plan.approvedAt?.toISOString() ?? null } : null,
          steps: steps.map((s) => ({ seq: s.seq, kind: s.kind, tool: s.tool, effect: s.effect, status: s.status, message: s.message, params: (s.params ?? {}) as Record<string, string | number>, durationMs: s.durationMs, input: s.input, output: s.output })),
        }
      : null,
    runs: runs.map((r) => ({ id: r.id, status: r.status, startedAt: r.startedAt.toISOString(), startedBy: person(r.startedById), choice: (r.outcome as { choice?: string } | null)?.choice ?? null })),
    signals: pending ? { since: since!.toISOString(), basis: lastFinished ? ('RUN' as const) : ('PLAN' as const), deferred: pending[0], submitted: pending[1], imports: pending[2] } : null,
    tools: Object.values(TOOLS).map((t) => ({ name: t.name, effect: t.effect, allowed: t.roles.includes(actor.role) })),
    canRun: true,
  };
}
export type AgentView = Awaited<ReturnType<typeof agentView>>;
