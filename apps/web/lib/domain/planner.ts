/**
 * Verification planner (deterministic TypeScript solver; also the fallback when CP-SAT is unavailable).
 *
 * Decision: which safety-eligible verification tasks to schedule, on which qualified counter, so that the
 * number of distinct customer order lines whose required positions are ALL verified before their latest
 * useful time is maximised (optionally risk-weighted). Hard constraints: labour budget, worker shift
 * capacity, qualification, access window, deadline, no overlap, mandatory tasks. Coverage ≠ recovery.
 *
 * Contract: PlanInput / PlanResult mirror services/intelligence/app/optimizer/contract.py (version 1).
 */

export const PLAN_CONTRACT_VERSION = '1';

export interface PlanTaskInput {
  id: string; // stable id, e.g. "sku|location"
  skuId: string;
  locationId: string;
  durationMins: number; // travel + count + investigation + correction buffer
  safetyClass: 'FLOOR' | 'UPPER_RACK' | 'LIVE_AISLE';
  requiredQualification: string | null;
  accessFromMin: number | null;
  accessToMin: number | null;
  deadlineMin: number | null; // latest useful completion, minutes from plan start (null = end of shift)
  mandatory: boolean;
  /** Safety eligibility decided upstream from site policy (e.g. live aisle without window). */
  safetyEligible: boolean;
  safetyNote: string | null;
  /** Optional model risk score in [0,1] for ML-enhanced weighting (ranking information only). */
  risk: number | null;
  /** Transparent deterministic uncertainty score in [0,1] (lib/domain/rules.ts). */
  ruleScore?: number | null;
  knownGap: number | null; // |ERP-WMS| or |WMS-physical| known delta, for the largest-gap baseline
  /** Stable human key (location|sku) for deterministic tie-breaks; ids may be regenerated on reseed. */
  sortKey?: string;
  /** Mid-shift re-plan: the operator who already holds this count. Kept when it costs no order line. */
  preferredWorkerId?: string | null;
}
const tieKey = (t: PlanTaskInput) => t.sortKey ?? t.id;
export interface PlanWorker {
  id: string;
  shiftMins: number;
  qualifications: string[];
  /** Minutes already committed to tasks assigned earlier: new work for this worker starts after them. */
  availableFromMin?: number;
}
const freeFrom = (w: PlanWorker) => w.availableFromMin ?? 0;
export interface PlanLine {
  lineId: string;
  requiredTaskIds: string[];
  deadlineMin: number | null;
  confirmedShort: boolean;
}
export type Policy = 'DETERMINISTIC' | 'ML_ENHANCED' | 'LARGEST_GAP';
export interface PlanInput {
  contractVersion: string;
  policy: Policy;
  budgetMins: number;
  tasks: PlanTaskInput[];
  workers: PlanWorker[];
  lines: PlanLine[];
  timeLimitSec?: number;
}
export interface ScheduledTask {
  taskId: string;
  workerId: string;
  startMin: number;
  endMin: number;
  linesServed: string[];
  reason: string;
}
export interface OmittedTask {
  taskId: string;
  reason:
    | 'SAFETY_INELIGIBLE'
    | 'NO_QUALIFIED_WORKER'
    | 'DEADLINE_UNREACHABLE'
    | 'BUDGET_OR_CAPACITY'
    | 'NO_ORDER_LINE_BENEFIT';
  detail?: string;
}
export interface PlanResult {
  contractVersion: string;
  policy: Policy;
  solver: 'EXACT_TS' | 'GREEDY_TS' | 'CPSAT';
  status: 'OPTIMAL' | 'FEASIBLE' | 'TIMEOUT' | 'INFEASIBLE';
  budgetMins: number;
  minutesUsed: number;
  objective: number;
  coveredLineIds: string[];
  totalLines: number;
  schedule: ScheduledTask[];
  omitted: OmittedTask[];
  notes: string[];
}

export const EXACT_MAX_TASKS = 14;

/** Line weight in integer milli-units. Confirmed shortages dominate uncertain ML ranks by policy. */
export function lineWeight(line: PlanLine, tasks: Map<string, PlanTaskInput>, policy: Policy): number {
  if (line.confirmedShort) return 3000; // known shortages dominate uncertain ranks (documented policy)
  if (policy === 'LARGEST_GAP') return 1000;
  // Same objective for both policies; only the uncertainty source differs (rules vs trained model).
  // Conservative aggregation: a line is as uncertain as its most uncertain required position.
  const scores = line.requiredTaskIds
    .map((t) => (policy === 'ML_ENHANCED' ? tasks.get(t)?.risk : tasks.get(t)?.ruleScore))
    .filter((r): r is number => typeof r === 'number');
  const r = scores.length ? Math.max(...scores) : 0;
  return 1000 + Math.round(1000 * Math.min(1, Math.max(0, r)));
}

function eligibility(t: PlanTaskInput, workers: PlanWorker[]): OmittedTask | null {
  if (!t.safetyEligible) return { taskId: t.id, reason: 'SAFETY_INELIGIBLE', detail: t.safetyNote ?? undefined };
  if (!workers.some((w) => !t.requiredQualification || w.qualifications.includes(t.requiredQualification)))
    return { taskId: t.id, reason: 'NO_QUALIFIED_WORKER', detail: t.requiredQualification ?? undefined };
  const earliest = (t.accessFromMin ?? 0) + t.durationMins;
  const latest = Math.min(t.accessToMin ?? Infinity, t.deadlineMin ?? Infinity, Math.max(...workers.map((w) => w.shiftMins)));
  const soonest = Math.max(earliest, Math.min(...workers.map((w) => freeFrom(w) + t.durationMins)));
  if (soonest > latest) return { taskId: t.id, reason: 'DEADLINE_UNREACHABLE' };
  return null;
}

/**
 * Feasibility of a task set: earliest-deadline-first list scheduling onto qualified workers.
 * Returns a schedule or null. (Exact for one worker without access windows; a sound check otherwise:
 * any schedule it returns is feasible, but it may reject a feasible set in rare window/multi-worker cases.)
 */
export function scheduleSet(ids: string[], tasks: Map<string, PlanTaskInput>, workers: PlanWorker[], lineDeadline: Map<string, number>): Map<string, { workerId: string; start: number; end: number }> | null {
  // Try keeping each count with its current operator first; fall back to free assignment, so the
  // preference never makes a feasible set look infeasible.
  if (ids.some((id) => tasks.get(id)?.preferredWorkerId)) {
    const kept = scheduleList(ids, tasks, workers, lineDeadline, true);
    if (kept) return kept;
  }
  return scheduleList(ids, tasks, workers, lineDeadline, false);
}
function scheduleList(ids: string[], tasks: Map<string, PlanTaskInput>, workers: PlanWorker[], lineDeadline: Map<string, number>, prefer: boolean): Map<string, { workerId: string; start: number; end: number }> | null {
  const list = ids.map((id) => tasks.get(id)!).sort((a, b) => effDeadline(a, lineDeadline) - effDeadline(b, lineDeadline) || tieKey(a).localeCompare(tieKey(b)));
  const free = new Map(workers.map((w) => [w.id, freeFrom(w)]));
  const out = new Map<string, { workerId: string; start: number; end: number }>();
  for (const t of list) {
    let best: { workerId: string; start: number; end: number } | null = null;
    for (const w of workers) {
      if (t.requiredQualification && !w.qualifications.includes(t.requiredQualification)) continue;
      const start = Math.max(free.get(w.id)!, t.accessFromMin ?? 0);
      const end = start + t.durationMins;
      const limit = Math.min(w.shiftMins, t.accessToMin ?? Infinity, effDeadline(t, lineDeadline));
      if (end > limit) continue;
      if (prefer && t.preferredWorkerId === w.id) { best = { workerId: w.id, start, end }; break; }
      // Ties keep the earlier worker in the input order (the server sorts workers by email): never compare ids,
      // which are regenerated on every reseed and would make the same inputs schedule differently.
      if (!best || end < best.end) best = { workerId: w.id, start, end };
    }
    if (!best) return null;
    free.set(best.workerId, best.end);
    out.set(t.id, best);
  }
  return out;
}
function effDeadline(t: PlanTaskInput, lineDeadline: Map<string, number>) {
  return Math.min(t.deadlineMin ?? Infinity, lineDeadline.get(t.id) ?? Infinity);
}

function evaluate(sel: Set<string>, lines: PlanLine[], weights: Map<string, number>) {
  let obj = 0;
  const covered: string[] = [];
  for (const l of lines) {
    if (l.requiredTaskIds.length && l.requiredTaskIds.every((t) => sel.has(t))) {
      obj += weights.get(l.lineId)!;
      covered.push(l.lineId);
    }
  }
  return { obj, covered };
}

export function solvePlan(input: PlanInput): PlanResult {
  const notes: string[] = [];
  const taskMap = new Map(input.tasks.map((t) => [t.id, t]));
  const keyOf = (ids: Iterable<string>) => [...ids].map((id) => (taskMap.get(id) ? tieKey(taskMap.get(id)!) : id)).sort().join();
  const omitted: OmittedTask[] = [];
  const eligible: PlanTaskInput[] = [];
  for (const t of [...input.tasks].sort((a, b) => tieKey(a).localeCompare(tieKey(b)))) {
    const bad = eligibility(t, input.workers);
    if (bad) omitted.push(bad);
    else eligible.push(t);
  }
  const eligibleIds = new Set(eligible.map((t) => t.id));
  // A line is only coverable if all of its required tasks are eligible; its deadline binds its tasks.
  const lines = input.lines.filter((l) => l.requiredTaskIds.length > 0);
  const weights = new Map(lines.map((l) => [l.lineId, lineWeight(l, taskMap, input.policy)]));
  const coverable = lines.filter((l) => l.requiredTaskIds.every((t) => eligibleIds.has(t)));
  const mandatory = eligible.filter((t) => t.mandatory).map((t) => t.id);
  const unsafeMandatory = input.tasks.filter((t) => t.mandatory && !eligibleIds.has(t.id));
  if (unsafeMandatory.length) notes.push(`MANDATORY_NOT_SCHEDULABLE:${unsafeMandatory.map((t) => t.id).join(',')}`);

  // Deadline of a task = min deadline of coverable lines it serves (it is useless to those lines after that).
  const taskLines = new Map<string, string[]>();
  for (const l of coverable) for (const t of l.requiredTaskIds) taskLines.set(t, [...(taskLines.get(t) ?? []), l.lineId]);
  const lineDeadline = new Map<string, number>();
  for (const l of coverable) {
    if (l.deadlineMin === null) continue;
    for (const t of l.requiredTaskIds) lineDeadline.set(t, Math.min(lineDeadline.get(t) ?? Infinity, l.deadlineMin));
  }

  const mandatorySched = scheduleSet(mandatory, taskMap, input.workers, new Map());
  const mandatoryMins = mandatory.reduce((a, id) => a + taskMap.get(id)!.durationMins, 0);
  if (!mandatorySched || mandatoryMins > input.budgetMins) {
    return {
      contractVersion: PLAN_CONTRACT_VERSION,
      policy: input.policy,
      solver: 'EXACT_TS',
      status: 'INFEASIBLE',
      budgetMins: input.budgetMins,
      minutesUsed: 0,
      objective: 0,
      coveredLineIds: [],
      totalLines: lines.length,
      schedule: [],
      omitted,
      notes: [...notes, `MANDATORY_EXCEEDS_CAPACITY:${mandatoryMins}`],
    };
  }

  // Candidate optional tasks: those that serve at least one coverable line (the largest-gap baseline
  // ranks by known gap instead and may pick tasks with no order benefit — that is the baseline's nature).
  let candidates = eligible.filter((t) => !t.mandatory);
  if (input.policy !== 'LARGEST_GAP') {
    for (const t of candidates) if (!taskLines.has(t.id)) omitted.push({ taskId: t.id, reason: 'NO_ORDER_LINE_BENEFIT' });
    candidates = candidates.filter((t) => taskLines.has(t.id));
  }

  let best: { sel: string[]; obj: number; mins: number } = { sel: [...mandatory], obj: evaluate(new Set(mandatory), coverable, weights).obj, mins: mandatoryMins };
  let solver: PlanResult['solver'] = 'EXACT_TS';
  let status: PlanResult['status'] = 'OPTIMAL';

  if (input.policy === 'LARGEST_GAP') {
    // Baseline: take tasks in descending known gap, keep if budget and schedule remain feasible.
    solver = 'GREEDY_TS';
    status = 'FEASIBLE';
    const order = [...candidates].sort((a, b) => (b.knownGap ?? -1) - (a.knownGap ?? -1) || tieKey(a).localeCompare(tieKey(b)));
    const sel = [...mandatory];
    let mins = mandatoryMins;
    for (const t of order) {
      if (mins + t.durationMins > input.budgetMins) continue;
      if (!scheduleSet([...sel, t.id], taskMap, input.workers, new Map())) continue;
      sel.push(t.id);
      mins += t.durationMins;
    }
    best = { sel, obj: evaluate(new Set(sel), coverable, weights).obj, mins };
    notes.push('BASELINE_LARGEST_KNOWN_GAP');
  } else if (candidates.length <= EXACT_MAX_TASKS) {
    const n = candidates.length;
    for (let mask = 1; mask < 1 << n; mask++) {
      let mins = mandatoryMins;
      const sel = [...mandatory];
      for (let i = 0; i < n; i++) if (mask & (1 << i)) {
        mins += candidates[i]!.durationMins;
        sel.push(candidates[i]!.id);
      }
      if (mins > input.budgetMins) continue;
      const { obj } = evaluate(new Set(sel), coverable, weights);
      // Lexicographic: objective desc, minutes asc, then sorted id list (deterministic tie-break).
      const better =
        obj > best.obj ||
        (obj === best.obj && mins < best.mins) ||
        (obj === best.obj && mins === best.mins && keyOf(sel) < keyOf(best.sel));
      if (!better) continue;
      if (!scheduleSet(sel, taskMap, input.workers, lineDeadline)) continue;
      best = { sel, obj, mins };
    }
    notes.push(`EXACT_SUBSET_SEARCH:${n}_CANDIDATES`);
  } else {
    // Bounded greedy: best marginal covered weight per minute, deadline-aware, feasibility-checked.
    solver = 'GREEDY_TS';
    status = 'FEASIBLE';
    const sel = new Set(mandatory);
    let mins = mandatoryMins;
    for (let guard = 0; guard < candidates.length; guard++) {
      let pick: { ids: string[]; gain: number; cost: number } | null = null;
      for (const l of coverable) {
        const missing = l.requiredTaskIds.filter((t) => !sel.has(t));
        if (!missing.length) continue;
        const cost = missing.reduce((a, t) => a + taskMap.get(t)!.durationMins, 0);
        if (mins + cost > input.budgetMins) continue;
        const trial = new Set([...sel, ...missing]);
        const gain = evaluate(trial, coverable, weights).obj - evaluate(sel, coverable, weights).obj;
        if (!pick || gain / cost > pick.gain / pick.cost || (gain / cost === pick.gain / pick.cost && keyOf(missing) < keyOf(pick.ids))) {
          if (scheduleSet([...trial], taskMap, input.workers, lineDeadline)) pick = { ids: missing, gain, cost };
        }
      }
      if (!pick) break;
      pick.ids.forEach((id) => sel.add(id));
      mins += pick.cost;
    }
    best = { sel: [...sel], obj: evaluate(sel, coverable, weights).obj, mins };
    notes.push(`GREEDY_ABOVE_EXACT_LIMIT:${candidates.length}>${EXACT_MAX_TASKS}`);
  }

  const sched = scheduleSet(best.sel, taskMap, input.workers, input.policy === 'LARGEST_GAP' ? new Map() : lineDeadline)!;
  // Coverage counts only when every required task finishes by the line's latest useful time.
  const covered = evaluate(new Set(best.sel), coverable, weights).covered.filter((lid) => {
    const l = coverable.find((x) => x.lineId === lid)!;
    return l.deadlineMin === null || l.requiredTaskIds.every((t) => (sched.get(t)?.end ?? Infinity) <= l.deadlineMin!);
  });
  const coveredSet = new Set(covered);
  best.obj = covered.reduce((a, lid) => a + weights.get(lid)!, 0);
  const selected = new Set(best.sel);
  for (const t of candidates) if (!selected.has(t.id)) omitted.push({ taskId: t.id, reason: 'BUDGET_OR_CAPACITY' });
  const schedule: ScheduledTask[] = best.sel
    .map((id) => {
      const s = sched.get(id)!;
      const served = (taskLines.get(id) ?? []).filter((l) => coveredSet.has(l));
      const t = taskMap.get(id)!;
      return {
        taskId: id,
        workerId: s.workerId,
        startMin: s.start,
        endMin: s.end,
        linesServed: served,
        reason: t.mandatory ? 'MANDATORY' : served.length ? 'COVERS_ORDER_LINES' : input.policy === 'LARGEST_GAP' ? 'LARGEST_KNOWN_GAP' : 'SUPPORTS_PARTIAL_COVERAGE',
      };
    })
    .sort((a, b) => a.startMin - b.startMin || a.workerId.localeCompare(b.workerId));
  return {
    contractVersion: PLAN_CONTRACT_VERSION,
    policy: input.policy,
    solver,
    status,
    budgetMins: input.budgetMins,
    minutesUsed: best.mins,
    objective: best.obj,
    coveredLineIds: covered.sort(),
    totalLines: lines.length,
    schedule,
    omitted: omitted.sort((a, b) => a.taskId.localeCompare(b.taskId)),
    notes,
  };
}

/** Independent re-validation (used at commit time and in tests): every schedule is feasible. */
export function validateResult(input: PlanInput, r: PlanResult): string[] {
  const errs: string[] = [];
  const tasks = new Map(input.tasks.map((t) => [t.id, t]));
  const workers = new Map(input.workers.map((w) => [w.id, w]));
  let mins = 0;
  const byWorker = new Map<string, ScheduledTask[]>();
  for (const s of r.schedule) {
    const t = tasks.get(s.taskId);
    const w = workers.get(s.workerId);
    if (!t || !w) { errs.push(`UNKNOWN_REF:${s.taskId}`); continue; }
    mins += t.durationMins;
    if (!t.safetyEligible) errs.push(`UNSAFE:${t.id}`);
    if (t.requiredQualification && !w.qualifications.includes(t.requiredQualification)) errs.push(`UNQUALIFIED:${t.id}`);
    if (s.endMin - s.startMin !== t.durationMins) errs.push(`DURATION:${t.id}`);
    if (t.accessFromMin !== null && s.startMin < t.accessFromMin) errs.push(`WINDOW_START:${t.id}`);
    if (t.accessToMin !== null && s.endMin > t.accessToMin) errs.push(`WINDOW_END:${t.id}`);
    if (s.endMin > w.shiftMins) errs.push(`SHIFT:${t.id}`);
    if (s.startMin < freeFrom(w)) errs.push(`COMMITTED_TIME:${t.id}`);
    byWorker.set(w.id, [...(byWorker.get(w.id) ?? []), s]);
  }
  if (mins > input.budgetMins) errs.push(`BUDGET:${mins}>${input.budgetMins}`);
  for (const [wid, list] of byWorker) {
    const sorted = [...list].sort((a, b) => a.startMin - b.startMin);
    for (let i = 1; i < sorted.length; i++) if (sorted[i]!.startMin < sorted[i - 1]!.endMin) errs.push(`OVERLAP:${wid}`);
  }
  const sel = new Set(r.schedule.map((s) => s.taskId));
  const end = new Map(r.schedule.map((s) => [s.taskId, s.endMin]));
  for (const lid of r.coveredLineIds) {
    const l = input.lines.find((x) => x.lineId === lid);
    if (!l) { errs.push(`UNKNOWN_LINE:${lid}`); continue; }
    if (!l.requiredTaskIds.every((t) => sel.has(t))) errs.push(`LINE_NOT_FULLY_COVERED:${lid}`);
    if (l.deadlineMin !== null && l.requiredTaskIds.some((t) => (end.get(t) ?? Infinity) > l.deadlineMin!)) errs.push(`LINE_LATE:${lid}`);
  }
  for (const t of input.tasks) if (t.mandatory && t.safetyEligible && !sel.has(t.id) && r.status !== 'INFEASIBLE') errs.push(`MANDATORY_MISSING:${t.id}`);
  return errs;
}
