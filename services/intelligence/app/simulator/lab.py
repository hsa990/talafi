"""TALAFI Lab — operational simulation comparing verification policies under equal labour.

Each seed: build a world, warm it up 60 days with a background ABC + random-audit programme (history for
features), then clone that state once per policy and run the evaluation horizon. All clones share the
same exogenous streams (keyed RNG) and the same random-audit minutes; only the policy's own budget use
differs. Policies receive `Observation` (records, events, past count outcomes, orders) — never truth.

Policies
  NONE           random audits only (counterfactual reference for "recovered" lines)
  RANDOM         uniform random cycle counts
  ABC            movement-class rotation
  LARGEST_GAP    largest known ERP-WMS gap first
  DETERMINISTIC  order-aware coverage planner weighted by transparent rules
  ML_ENHANCED    identical planner weighted by the trained model's risk score (ablation pair)

Not a calibrated digital twin of DC 407. Results are synthetic.
"""
from __future__ import annotations

import math
import time
from typing import Callable, Dict, List, Optional

import numpy as np

from ..features import compute, rule_score
from ..world import Observation, Params, World, abc_policy, history_for, key_rng, task_minutes_obs

POLICIES = ["NONE", "RANDOM", "ABC", "LARGEST_GAP", "DETERMINISTIC", "ML_ENHANCED"]


def planner_policy(score_fn: Callable[[Observation], Dict[int, float]]):
    """Order-aware coverage (Python port of the TS/CP-SAT objective; one 4h window, so no sequencing).
    Weight per due line = 1000 + 1000 * max score of its allocated positions."""

    def pol(obs: Observation, budget: int) -> List[int]:
        scores = score_fn(obs)
        lines = []
        for l in obs.due_lines:
            req = sorted({p for p, _ in obs.allocations[l.id]})
            w = 1000 + int(round(1000 * max(scores.get(p, 0.0) for p in req)))
            lines.append((l.id, req, w))
        chosen: List[int] = []
        sel = set()
        used = 0
        while True:
            best = None
            for lid, req, w in lines:
                missing = [p for p in req if p not in sel]
                if not missing:
                    continue
                cost = sum(task_minutes_obs(obs.positions[p]) for p in missing)
                if used + cost > budget:
                    continue
                gain = sum(w2 for lid2, req2, w2 in lines if all((p in sel) or (p in missing) for p in req2) and not all(p in sel for p in req2))
                key = (gain / cost, -cost, lid)
                if best is None or key > best[0]:
                    best = (key, missing, cost)
            if best is None:
                break
            for p in best[1]:
                sel.add(p)
                chosen.append(p)
            used += best[2]
        # leftover minutes: preventive counts on highest-scored positions (same rule for both policies)
        for p in sorted(range(len(obs.positions)), key=lambda i: (-scores.get(i, 0.0), i)):
            if p in sel:
                continue
            c = task_minutes_obs(obs.positions[p])
            if used + c <= budget:
                sel.add(p)
                chosen.append(p)
                used += c
        return chosen

    return pol


def rules_scores(obs: Observation) -> Dict[int, float]:
    return {p.idx: rule_score(compute(history_for(obs, p.idx))) for p in obs.positions}


def make_ml_scores(predictor):
    def fn(obs: Observation) -> Dict[int, float]:
        hs = [history_for(obs, p.idx) for p in obs.positions]
        preds = predictor.predict(hs)
        return {obs.positions[i].idx: preds[i]["score"] for i in range(len(hs))}

    return fn


def make_policy(name: str, seed: int, predictor=None):
    if name == "NONE":
        return None
    if name == "RANDOM":
        def pol(obs, budget):
            r = key_rng(seed, "randcc", obs.day)
            out, used = [], 0
            for i in r.permutation(len(obs.positions)):
                c = task_minutes_obs(obs.positions[int(i)])
                if used + c <= budget:
                    out.append(int(i))
                    used += c
            return out
        return pol
    if name == "ABC":
        return abc_policy
    if name == "LARGEST_GAP":
        def pol(obs, budget):
            gap = {}
            for s in obs.skus:
                gap[s.idx] = abs(obs.erp[s.idx] - sum(obs.positions[i].rec for i in s.positions))
            order = sorted(obs.positions, key=lambda p: (-gap[p.sku], p.loc.zone_kind != "PICK", p.idx))
            out, used = [], 0
            for p in order:
                c = task_minutes_obs(p)
                if used + c <= budget:
                    out.append(p.idx)
                    used += c
            return out
        return pol
    if name == "DETERMINISTIC":
        return planner_policy(rules_scores)
    if name == "ML_ENHANCED":
        if predictor is None:
            raise RuntimeError("ML_ENHANCED requires a trained model")
        return planner_policy(make_ml_scores(predictor))
    raise ValueError(name)


def run_seed(seed: int, regime: str, horizon_days: int, budget_mins: int, audit_mins: int, policies: List[str], predictor=None, n_skus: int = 60) -> Dict:
    base = World(seed, Params.for_regime(regime, n_skus=n_skus), epoch_label=f"lab{seed}")
    base.warmup(60, background_counts_mins=30, audit_mins=10)
    start_day = base.day
    out: Dict[str, Dict] = {}
    for name in policies:
        w = base.clone()
        pol = make_policy(name, seed, predictor)
        tasks = hits = pre = 0
        minutes = 0
        recovered_units = 0
        lines: Dict[str, dict] = {}
        disc_at_pick = 0
        adj_before = len(w.adjustments)
        for _ in range(horizon_days):
            st = w.advance_day(pol, budget_mins if pol else 0, audit_mins)
            tasks += len(st["verified"])
            hits += len(st["found"])
            pre += st["pre_pick_detections"]
            recovered_units += st["recovered_units"]
            minutes += sum(task_minutes_obs_pos(w, p) for p in st["verified"])
            for l in st["lines"]:
                lines[l["line"]] = l
                if l["short"] > 0:
                    disc_at_pick += 1
        adj = w.adjustments[adj_before:]
        adj_value = sum(abs(q) * w.skus[s].cost for (_, s, q) in adj)
        short_lines = sum(1 for l in lines.values() if l["short"] > 0)
        out[name] = {
            "lines_due": len(lines),
            "short_lines": short_lines,
            "short_units": int(sum(l["short"] for l in lines.values())),
            "complete_lines": len(lines) - short_lines,
            "tasks": tasks,
            "count_minutes": minutes,
            "discrepancies_found": hits,
            "verifications_without_discrepancy": tasks - hits,
            "pre_pick_detections": pre,
            "discoveries_at_pick": disc_at_pick,
            "units_found_by_search": recovered_units,
            "end_accuracy_latent": float(np.mean([p.rec == p.true for p in w.pos])),
            "adjustment_gross_halalas": int(adj_value),
            "_short_ids": sorted(lid for lid, l in lines.items() if l["short"] > 0),
        }
    ref = set(out["NONE"]["_short_ids"]) if "NONE" in out else None
    for name, r in out.items():
        s = set(r.pop("_short_ids"))
        if ref is not None:
            r["recovered_lines_vs_none"] = len(ref - s)
            r["worsened_lines_vs_none"] = len(s - ref)
            hours = r["count_minutes"] / 60.0
            r["recovered_lines_per_labour_hour"] = (r["recovered_lines_vs_none"] / hours) if hours > 0 else None
        denom = r["pre_pick_detections"] + r["discoveries_at_pick"]
        r["pre_pick_detection_rate"] = r["pre_pick_detections"] / denom if denom else None
        r["sla_compliance"] = r["complete_lines"] / r["lines_due"] if r["lines_due"] else None
    return {"seed": seed, "regime": regime, "start_day": start_day, "policies": out}


def task_minutes_obs_pos(w: World, pidx: int) -> int:
    p = w.pos[pidx]
    return p.loc.travel_mins + 4 + (3 if p.loc.safety_class == "UPPER_RACK" else 0)


def summarise(runs: List[Dict], metric_keys: List[str]) -> Dict:
    pols = list(runs[0]["policies"].keys())
    summary = {}
    for p in pols:
        summary[p] = {}
        for k in metric_keys:
            vals = [r["policies"][p][k] for r in runs if r["policies"][p].get(k) is not None]
            if not vals:
                summary[p][k] = None
                continue
            arr = np.array(vals, dtype=float)
            summary[p][k] = {"mean": float(arr.mean()), "sd": float(arr.std(ddof=1)) if len(arr) > 1 else 0.0, "total": float(arr.sum()), "n": len(arr)}
    return summary


def paired(runs: List[Dict], a: str, b: str, k: str) -> Optional[Dict]:
    """Paired difference a-b across seeds with a normal-approximation 95% CI."""
    d = [r["policies"][a][k] - r["policies"][b][k] for r in runs if r["policies"][a].get(k) is not None and r["policies"][b].get(k) is not None]
    if len(d) < 2:
        return None
    arr = np.array(d, dtype=float)
    se = arr.std(ddof=1) / math.sqrt(len(arr))
    return {"metric": k, "a": a, "b": b, "mean_diff": float(arr.mean()), "ci95": [float(arr.mean() - 1.96 * se), float(arr.mean() + 1.96 * se)], "n": len(arr),
            "a_better_seeds": int((arr < 0).sum()) if k in ("short_lines", "short_units") else int((arr > 0).sum())}


METRICS = ["lines_due", "short_lines", "short_units", "recovered_lines_vs_none", "worsened_lines_vs_none", "pre_pick_detections", "discoveries_at_pick",
           "pre_pick_detection_rate", "tasks", "count_minutes", "discrepancies_found", "verifications_without_discrepancy", "units_found_by_search",
           "recovered_lines_per_labour_hour", "sla_compliance", "end_accuracy_latent", "adjustment_gross_halalas"]


def experiment(seeds: List[int], regime: str, horizon_days: int, budget_mins: int, audit_mins: int, policies: List[str], predictor=None,
               cancel: Optional[Callable[[], bool]] = None, progress: Optional[Callable[[int, int], None]] = None) -> Dict:
    t0 = time.time()
    runs = []
    for i, s in enumerate(seeds):
        if cancel and cancel():
            break
        runs.append(run_seed(s, regime, horizon_days, budget_mins, audit_mins, policies, predictor))
        if progress:
            progress(i + 1, len(seeds))
    res = {
        "config": {"seeds": seeds[: len(runs)], "regime": regime, "horizon_days": horizon_days, "budget_mins_per_day": budget_mins,
                   "random_audit_mins_per_day": audit_mins, "policies": policies, "warmup_days": 60,
                   "model_version": getattr(predictor, "version", None) if predictor else None, "world": "synthetic-world-v1"},
        "n_seeds": len(runs),
        "summary": summarise(runs, METRICS) if runs else {},
        "paired": [],
        "runs": runs,
        "seconds": round(time.time() - t0, 1),
    }
    if runs and "ML_ENHANCED" in policies and "DETERMINISTIC" in policies:
        for k in ("short_lines", "short_units", "recovered_lines_vs_none", "pre_pick_detections", "discrepancies_found"):
            p = paired(runs, "ML_ENHANCED", "DETERMINISTIC", k)
            if p:
                res["paired"].append(p)
    if runs and "DETERMINISTIC" in policies:
        for base in ("ABC", "LARGEST_GAP", "RANDOM"):
            if base in policies:
                p = paired(runs, "DETERMINISTIC", base, "short_lines")
                if p:
                    res["paired"].append(p)
    return res
