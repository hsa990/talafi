/**
 * Shift agent tool registry. Each tool wraps an existing TALAFI service, declares who may call it and
 * what kind of effect it has, and validates its output against a schema before the agent uses it.
 *
 * Effects:
 *   READ     reads data, writes nothing.
 *   ANALYSE  computes, or writes TALAFI's own analysis records (a reconciliation run). Never a source system.
 *   PROPOSE  saves a draft for a person to decide on.
 *
 * There is deliberately no tool that approves, adjusts inventory, edits a count, exports corrections or
 * closes a case. Those stay with people, and tests assert they never appear here.
 */
import { z } from 'zod';
import type { Role } from '@prisma/client';
import { db } from '../db';
import type { Actor } from '../actor';
import { latestBatches, latestRun, runReconciliation } from '../services/recon';
import { getExposure } from '../services/exposure';
import { computePlan, savePlan, PLANNER_ROLES, type ComputedPlan, type PlanMode } from '../services/planner';
import { AT_RISK_STATES } from '@/lib/domain/exposure';
import { asWallClock } from '../clock';

export type Effect = 'READ' | 'ANALYSE' | 'PROPOSE';
export interface AgentTool<I, O> {
  name: string;
  effect: Effect;
  roles: readonly Role[];
  input: z.ZodType<I>;
  output: z.ZodType<O>;
  run: (actor: Actor, input: I, mem: AgentMemory) => Promise<O>;
}
/** Working memory for one run: full solver results stay server-side; steps record summaries. */
export interface AgentMemory {
  since: Date;
  plans: Partial<Record<PlanMode, ComputedPlan>>;
}

const PLANNERS = PLANNER_ROLES;
const zEmpty = z.object({}).strict();

const zSignals = z.object({
  since: z.string(),
  deferred: z.array(z.object({ taskId: z.string(), skuCode: z.string(), locationCode: z.string(), operator: z.string(), reason: z.string().nullable() })),
  submitted: z.number().int().nonnegative(),
  mismatches: z.number().int().nonnegative(),
  imports: z.array(z.object({ kind: z.string(), fileName: z.string(), status: z.string() })),
  open: z.object({ assigned: z.number().int(), inProgress: z.number().int() }),
});
const readSignals: AgentTool<z.infer<typeof zEmpty>, z.infer<typeof zSignals>> = {
  name: 'read_shift_signals',
  effect: 'READ',
  roles: PLANNERS,
  input: zEmpty,
  output: zSignals,
  async run(actor, _i, mem) {
    const since = mem.since;
    const wall = asWallClock(since, actor.now);
    const t = actor.tenantId;
    const [deferred, submitted, counts, imports, open] = await Promise.all([
      db.countTask.findMany({ where: { tenantId: t, status: 'DEFERRED_SAFETY', updatedAt: { gt: wall } }, orderBy: { updatedAt: 'asc' } }),
      db.countTask.count({ where: { tenantId: t, status: 'SUBMITTED', updatedAt: { gt: wall } } }),
      db.physicalCount.findMany({ where: { tenantId: t, countedAt: { gt: since, lte: actor.now } }, select: { observedQty: true, systemQtyAtCount: true } }),
      db.importBatch.findMany({ where: { tenantId: t, createdAt: { gt: wall } }, orderBy: { createdAt: 'asc' }, select: { kind: true, fileName: true, status: true } }),
      db.countTask.groupBy({ by: ['status'], where: { tenantId: t, status: { in: ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED'] } }, _count: true }),
    ]);
    const [skus, locs, users] = await Promise.all([
      db.sku.findMany({ where: { id: { in: deferred.map((d) => d.skuId) } }, select: { id: true, code: true } }),
      db.location.findMany({ where: { id: { in: deferred.map((d) => d.locationId) } }, select: { id: true, code: true } }),
      db.user.findMany({ where: { id: { in: deferred.map((d) => d.assignedToId).filter((x): x is string => !!x) } }, select: { id: true, name: true } }),
    ]);
    const n = (s: string) => open.find((o) => o.status === s)?._count ?? 0;
    return {
      since: since.toISOString(),
      deferred: deferred.map((d) => ({ taskId: d.id, skuCode: skus.find((x) => x.id === d.skuId)?.code ?? '', locationCode: locs.find((x) => x.id === d.locationId)?.code ?? '', operator: users.find((u) => u.id === d.assignedToId)?.name ?? '', reason: d.deferReason })),
      submitted,
      mismatches: counts.filter((c) => c.systemQtyAtCount !== null && c.systemQtyAtCount !== c.observedQty).length,
      imports: imports.map((b) => ({ kind: b.kind, fileName: b.fileName, status: b.status })),
      open: { assigned: n('ASSIGNED'), inProgress: n('IN_PROGRESS') + n('RECOUNT_REQUESTED') },
    };
  },
};

const zPairing = z.object({ paired: z.boolean(), erp: z.string().nullable(), wms: z.string().nullable(), waiting: z.array(z.string()) });
const checkSources: AgentTool<z.infer<typeof zEmpty>, z.infer<typeof zPairing>> = {
  name: 'check_source_pairing',
  effect: 'READ',
  roles: PLANNERS,
  input: zEmpty,
  output: zPairing,
  async run(actor) {
    const p = await latestBatches(actor.tenantId);
    return { paired: p.paired, erp: p.erp?.fileName ?? null, wms: p.wms?.fileName ?? null, waiting: p.waiting.map((w) => w.fileName) };
  },
};

const zRecon = z.object({ runId: z.string(), reused: z.boolean(), casesOpened: z.number().int().nonnegative() });
const reconcile: AgentTool<z.infer<typeof zEmpty>, z.infer<typeof zRecon>> = {
  name: 'run_reconciliation',
  effect: 'ANALYSE',
  // Same roles as the reconciliation endpoint: an operations manager may not run it, and neither may the agent on their behalf.
  roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'],
  input: zEmpty,
  output: zRecon,
  async run(actor) {
    const r = await runReconciliation(actor);
    return { runId: r.runId, reused: r.reused, casesOpened: 'casesOpened' in r ? (r.casesOpened ?? 0) : 0 };
  },
};

const zExposure = z.object({
  runId: z.string().nullable(),
  atRiskLines: z.number().int().nonnegative(),
  unverifiedLines: z.number().int().nonnegative(),
  readyVerifiedLines: z.number().int().nonnegative(),
  confirmedShortLines: z.number().int().nonnegative(),
});
const measureExposure: AgentTool<z.infer<typeof zEmpty>, z.infer<typeof zExposure>> = {
  name: 'measure_order_exposure',
  effect: 'READ',
  roles: PLANNERS,
  input: zEmpty,
  output: zExposure,
  async run(actor) {
    const e = await getExposure(actor);
    return { runId: e.runId, atRiskLines: e.rows.filter((r) => AT_RISK_STATES.includes(r.state)).length, unverifiedLines: e.summary.unverifiedLines, readyVerifiedLines: e.summary.readyVerifiedLines, confirmedShortLines: e.summary.confirmedShortLines };
  },
};

const zOption = z.object({
  mode: z.enum(['TOP_UP', 'REPLAN']),
  solver: z.string(),
  solverStatus: z.string(),
  fallback: z.string().nullable(),
  /** Lines protected by counts that stay in force, plus lines the new schedule covers. */
  protectedLines: z.number().int().nonnegative(),
  coveredByCommitted: z.number().int().nonnegative(),
  newlyCovered: z.number().int().nonnegative(),
  linesInScope: z.number().int().nonnegative(),
  minutesUsed: z.number().int().nonnegative(),
  budgetMins: z.number().int().nonnegative(),
  changes: z.object({ kept: z.number().int(), reassigned: z.number().int(), cancelled: z.number().int(), added: z.number().int() }),
});
export type PlanOption = z.infer<typeof zOption>;
const zMode = z.object({ mode: z.enum(['TOP_UP', 'REPLAN']) }).strict();
function summarise(p: ComputedPlan): PlanOption {
  const covered = p.ctx.coveredByCommitted?.length ?? 0;
  return {
    mode: p.ctx.mode as 'TOP_UP' | 'REPLAN',
    solver: p.result.solver,
    solverStatus: p.result.status,
    fallback: p.fallback,
    protectedLines: covered + p.result.coveredLineIds.length,
    coveredByCommitted: covered,
    newlyCovered: p.result.coveredLineIds.length,
    linesInScope: covered + p.result.totalLines,
    minutesUsed: p.result.minutesUsed,
    budgetMins: p.input.budgetMins,
    changes: { kept: p.changes.kept, reassigned: p.changes.reassigned, cancelled: p.changes.cancelled.length, added: p.changes.added },
  };
}
const solveOption: AgentTool<z.infer<typeof zMode>, PlanOption> = {
  name: 'solve_plan_option',
  effect: 'ANALYSE',
  roles: PLANNERS,
  input: zMode,
  output: zOption,
  async run(actor, i, mem) {
    const p = await computePlan(actor, { policy: 'DETERMINISTIC', mode: i.mode });
    mem.plans[i.mode] = p;
    return summarise(p);
  },
};

const zPropose = z.object({ mode: z.enum(['TOP_UP', 'REPLAN']), agentRunId: z.string().uuid() }).strict();
const zProposed = z.object({ planId: z.string(), status: z.literal('DRAFT') });
const proposePlan: AgentTool<z.infer<typeof zPropose>, z.infer<typeof zProposed>> = {
  name: 'propose_plan',
  effect: 'PROPOSE',
  roles: PLANNERS,
  input: zPropose,
  output: zProposed,
  async run(actor, i, mem) {
    const p = mem.plans[i.mode];
    if (!p) throw new Error('No solved option to propose');
    const saved = await savePlan(actor, p, { agentRunId: i.agentRunId });
    return { planId: saved.id, status: 'DRAFT' as const };
  },
};

export const TOOLS = { readSignals, checkSources, reconcile, measureExposure, solveOption, proposePlan } as const;
export const TOOL_LIST: AgentTool<never, unknown>[] = Object.values(TOOLS) as unknown as AgentTool<never, unknown>[];
/** The agent may not, and has no tool to, do any of these. Shown on the agent page and checked by tests. */
export const NOT_DELEGATED = ['approve_plan', 'submit_count', 'propose_correction', 'approve_correction', 'export_instructions', 'resolve_case', 'adjust_inventory'] as const;

export { latestRun };
