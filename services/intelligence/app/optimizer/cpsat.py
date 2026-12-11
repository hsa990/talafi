"""OR-Tools CP-SAT verification planner. Contract v1 mirrors apps/web/lib/domain/planner.ts.

Variables: x_t (task selected), a_tw (task t on worker w, optional interval), y_l (line covered).
Constraints: sum a_tw = x_t; worker NoOverlap; qualification; access window; shift; labour budget;
mandatory x_t = 1; y_l <= x_t for every required t; y_l => end_t <= deadline_l.
Objective: max sum(weight_l * y_l) * M - minutes_used (lexicographic via big-M), time-limited.
"""
from __future__ import annotations

from typing import Dict, List, Literal, Optional

from ortools.sat.python import cp_model
from pydantic import BaseModel

CONTRACT_VERSION = "1"


class PlanTask(BaseModel):
    id: str
    skuId: str
    locationId: str
    durationMins: int
    safetyClass: Literal["FLOOR", "UPPER_RACK", "LIVE_AISLE"]
    requiredQualification: Optional[str] = None
    accessFromMin: Optional[int] = None
    accessToMin: Optional[int] = None
    deadlineMin: Optional[int] = None
    mandatory: bool = False
    safetyEligible: bool = True
    safetyNote: Optional[str] = None
    risk: Optional[float] = None
    ruleScore: Optional[float] = None
    knownGap: Optional[int] = None
    sortKey: Optional[str] = None  # stable tie-break key (location|sku)
    preferredWorkerId: Optional[str] = None  # mid-shift re-plan: the operator who already holds this count


class PlanWorker(BaseModel):
    id: str
    shiftMins: int
    qualifications: List[str] = []
    availableFromMin: int = 0  # minutes already committed to earlier assigned tasks


class PlanLine(BaseModel):
    lineId: str
    requiredTaskIds: List[str]
    deadlineMin: Optional[int] = None
    confirmedShort: bool = False


class PlanInput(BaseModel):
    contractVersion: str
    policy: Literal["DETERMINISTIC", "ML_ENHANCED", "LARGEST_GAP"]
    budgetMins: int
    tasks: List[PlanTask]
    workers: List[PlanWorker]
    lines: List[PlanLine]
    timeLimitSec: Optional[float] = 5.0


def line_weight(line: PlanLine, tasks: Dict[str, PlanTask], policy: str) -> int:
    if line.confirmedShort:
        return 3000
    if policy == "ML_ENHANCED":
        rs = [tasks[t].risk for t in line.requiredTaskIds if t in tasks and tasks[t].risk is not None]
    elif policy == "DETERMINISTIC":
        rs = [tasks[t].ruleScore for t in line.requiredTaskIds if t in tasks and tasks[t].ruleScore is not None]
    else:
        return 1000
    r = max(rs) if rs else 0.0
    return 1000 + int(round(1000 * min(1.0, max(0.0, r))))


def solve(inp: PlanInput) -> dict:
    if inp.contractVersion != CONTRACT_VERSION:
        raise ValueError("contract version mismatch")
    tasks = {t.id: t for t in inp.tasks}
    omitted = []
    eligible: List[PlanTask] = []
    max_shift = max((w.shiftMins for w in inp.workers), default=0)
    for t in sorted(inp.tasks, key=lambda t: t.sortKey or t.id):
        if not t.safetyEligible:
            omitted.append({"taskId": t.id, "reason": "SAFETY_INELIGIBLE", "detail": t.safetyNote})
        elif not any(not t.requiredQualification or t.requiredQualification in w.qualifications for w in inp.workers):
            omitted.append({"taskId": t.id, "reason": "NO_QUALIFIED_WORKER", "detail": t.requiredQualification})
        elif max((t.accessFromMin or 0) + t.durationMins, min((w.availableFromMin + t.durationMins for w in inp.workers), default=10**9)) > min(t.accessToMin if t.accessToMin is not None else 10**9, t.deadlineMin if t.deadlineMin is not None else 10**9, max_shift):
            omitted.append({"taskId": t.id, "reason": "DEADLINE_UNREACHABLE"})
        else:
            eligible.append(t)
    el_ids = {t.id for t in eligible}
    lines = [l for l in inp.lines if l.requiredTaskIds]
    coverable = [l for l in lines if all(t in el_ids for t in l.requiredTaskIds)]
    serves: Dict[str, List[str]] = {}
    for l in coverable:
        for t in l.requiredTaskIds:
            serves.setdefault(t, []).append(l.lineId)
    notes = []
    candidates = [t for t in eligible if t.mandatory or t.id in serves]
    for t in eligible:
        if not t.mandatory and t.id not in serves:
            omitted.append({"taskId": t.id, "reason": "NO_ORDER_LINE_BENEFIT"})

    m = cp_model.CpModel()
    H = max_shift
    x, start, end, assign = {}, {}, {}, {}
    for t in candidates:
        x[t.id] = m.NewBoolVar(f"x_{t.id}")
        lo = t.accessFromMin or 0
        hi = min(t.accessToMin if t.accessToMin is not None else H, H)
        start[t.id] = m.NewIntVar(lo, max(lo, hi - t.durationMins), f"s_{t.id}")
        end[t.id] = m.NewIntVar(lo + t.durationMins, max(lo + t.durationMins, hi), f"e_{t.id}")
        m.Add(end[t.id] == start[t.id] + t.durationMins)
        if t.deadlineMin is not None:
            m.Add(end[t.id] <= t.deadlineMin).OnlyEnforceIf(x[t.id])
        if t.mandatory:
            m.Add(x[t.id] == 1)
    for w in inp.workers:
        ivs = []
        for t in candidates:
            if t.requiredQualification and t.requiredQualification not in w.qualifications:
                continue
            a = m.NewBoolVar(f"a_{t.id}_{w.id}")
            assign[(t.id, w.id)] = a
            ivs.append(m.NewOptionalIntervalVar(start[t.id], t.durationMins, end[t.id], a, f"iv_{t.id}_{w.id}"))
            m.Add(end[t.id] <= w.shiftMins).OnlyEnforceIf(a)
            if w.availableFromMin:
                m.Add(start[t.id] >= w.availableFromMin).OnlyEnforceIf(a)
        m.AddNoOverlap(ivs)
    for t in candidates:
        m.Add(sum(assign[(t.id, w.id)] for w in inp.workers if (t.id, w.id) in assign) == x[t.id])
    m.Add(sum(t.durationMins * x[t.id] for t in candidates) <= inp.budgetMins)
    y = {}
    weights = {l.lineId: line_weight(l, tasks, inp.policy) for l in coverable}
    for l in coverable:
        y[l.lineId] = m.NewBoolVar(f"y_{l.lineId}")
        for t in l.requiredTaskIds:
            m.AddImplication(y[l.lineId], x[t])
            if l.deadlineMin is not None:
                m.Add(end[t] <= l.deadlineMin).OnlyEnforceIf(y[l.lineId])
    minutes = sum(t.durationMins * x[t.id] for t in candidates)
    # Lexicographic: covered line weight, then keeping counts with the operator who already holds them
    # (fewer changes on the floor), then fewer minutes. Each tier's range is below one unit of the tier above.
    keep = [assign[(t.id, t.preferredWorkerId)] for t in candidates if t.preferredWorkerId and (t.id, t.preferredWorkerId) in assign]
    KB = inp.budgetMins + 1
    M = 10 * max(1, KB) * (len(keep) + 1)
    m.Maximize(sum(weights[l] * y[l] for l in y) * M + KB * sum(keep) - minutes)
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = float(inp.timeLimitSec or 5.0)
    # One search worker is deterministic: the same inputs give the same schedule, which a supervisor (and a
    # repeatable demo) relies on. Parallel search only for large problems, where speed matters more.
    solver.parameters.num_search_workers = 1 if len(candidates) <= 400 else 4
    solver.parameters.random_seed = 0
    st = solver.Solve(m)
    status = {cp_model.OPTIMAL: "OPTIMAL", cp_model.FEASIBLE: "FEASIBLE", cp_model.INFEASIBLE: "INFEASIBLE"}.get(st, "TIMEOUT")
    if status in ("INFEASIBLE", "TIMEOUT"):
        return {"contractVersion": CONTRACT_VERSION, "policy": inp.policy, "solver": "CPSAT", "status": status, "budgetMins": inp.budgetMins,
                "minutesUsed": 0, "objective": 0, "coveredLineIds": [], "totalLines": len(lines), "schedule": [], "omitted": omitted,
                "notes": notes + (["MANDATORY_OR_CONSTRAINTS_INFEASIBLE"] if status == "INFEASIBLE" else ["NO_SOLUTION_WITHIN_TIME_LIMIT"])}
    covered = sorted(l for l in y if solver.Value(y[l]))
    cov = set(covered)
    sched = []
    used = 0
    for t in candidates:
        if not solver.Value(x[t.id]):
            omitted.append({"taskId": t.id, "reason": "BUDGET_OR_CAPACITY"})
            continue
        wid = next(w.id for w in inp.workers if (t.id, w.id) in assign and solver.Value(assign[(t.id, w.id)]))
        used += t.durationMins
        served = [l for l in serves.get(t.id, []) if l in cov]
        sched.append({"taskId": t.id, "workerId": wid, "startMin": solver.Value(start[t.id]), "endMin": solver.Value(end[t.id]),
                      "linesServed": served, "reason": "MANDATORY" if t.mandatory else ("COVERS_ORDER_LINES" if served else "SUPPORTS_PARTIAL_COVERAGE")})
    sched.sort(key=lambda s: (s["startMin"], s["workerId"]))
    notes.append(f"CPSAT_WALL_SECONDS:{solver.WallTime():.2f}")
    return {"contractVersion": CONTRACT_VERSION, "policy": inp.policy, "solver": "CPSAT", "status": status, "budgetMins": inp.budgetMins,
            "minutesUsed": used, "objective": int(sum(weights[l] for l in covered)), "coveredLineIds": covered, "totalLines": len(lines),
            "schedule": sched, "omitted": sorted(omitted, key=lambda o: o["taskId"]), "notes": notes}
