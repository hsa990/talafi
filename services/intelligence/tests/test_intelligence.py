import copy

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.features import DAY, HistCount, HistEvent, PositionHistory, compute
from app.ml.model import get_predictor
from app.optimizer.cpsat import PlanInput, solve
from app.simulator.lab import make_policy, run_seed
from app.world import Observation, Params, World, observe


def test_observation_contains_no_truth():
    w = World(1, Params())
    w.warmup(5)
    obs = observe(w)
    assert all(not hasattr(p, "true") for p in obs.positions)
    for p in obs.positions:
        for c in p.counts:
            assert len(c) == 2  # (t, discrepant) only: no observed/recorded truth values


def test_policies_cannot_read_hidden_truth():
    """Perturbing latent truth while keeping records identical must not change any policy decision."""
    w = World(3, Params())
    w.warmup(20)
    w2 = copy.deepcopy(w)
    for p in w2.pos:
        p.true = p.true + 7  # different hidden reality, same records
    pr = get_predictor()
    for name in ("RANDOM", "ABC", "LARGEST_GAP", "DETERMINISTIC", "ML_ENHANCED"):
        pol = make_policy(name, 3, pr)
        assert pol(observe(w), 90) == pol(observe(w2), 90), name


def test_common_random_numbers_exogenous_streams_identical():
    """Two policies on one seed see the same order lines (exogenous demand) regardless of actions."""
    r = run_seed(11, "normal", 3, 60, 10, ["NONE", "DETERMINISTIC"])
    a, b = r["policies"]["NONE"], r["policies"]["DETERMINISTIC"]
    assert a["lines_due"] == b["lines_due"]


def test_world_is_reproducible():
    w1, w2 = World(5, Params()), World(5, Params())
    w1.warmup(10)
    w2.warmup(10)
    assert [p.rec for p in w1.pos] == [p.rec for p in w2.pos]
    assert [p.true for p in w1.pos] == [p.true for p in w2.pos]


def test_features_ignore_post_cutoff_records():
    base = dict(as_of=100 * DAY, level=0, safety_class="FLOOR", zone_kind="PICK", abc_class="A", recorded_qty=10, erp_sku_qty=10, wms_sku_qty=10)
    h1 = PositionHistory(**base, events=[HistEvent(t=99 * DAY, type="PICK", qty=-1)], counts=[HistCount(t=90 * DAY, discrepant=False)])
    h2 = PositionHistory(**base, events=[HistEvent(t=99 * DAY, type="PICK", qty=-1), HistEvent(t=101 * DAY, type="PICK", qty=-5)],
                         counts=[HistCount(t=90 * DAY, discrepant=False), HistCount(t=100.5 * DAY, discrepant=True)])
    assert compute(h1) == compute(h2)


def test_model_artifact_verified_and_deterministic():
    p = get_predictor()
    assert p.manifest["data_mode"] == "SYNTHETIC"
    h = PositionHistory(as_of=50 * DAY, level=3, safety_class="UPPER_RACK", zone_kind="BULK", abc_class="C", recorded_qty=4, erp_sku_qty=6, wms_sku_qty=4)
    a, b = p.predict([h])[0], p.predict([h])[0]
    assert a["score"] == b["score"]
    assert 0.0 <= a["score"] <= 1.0
    assert a["explanation"]["top"], "explanation computed from the model"


def scenario_c(policy):
    t = lambda i, d, g: {"id": i, "skuId": i, "locationId": "L" + i, "durationMins": d, "safetyClass": "FLOOR", "knownGap": g}
    return PlanInput(contractVersion="1", policy=policy, budgetMins=12, workers=[{"id": "W1", "shiftMins": 480}],
                     tasks=[t("BIG", 7, 100), t("GAP3", 7, 3), t("MATCHED", 5, 0)],
                     lines=[{"lineId": f"g{i}", "requiredTaskIds": ["GAP3"], "deadlineMin": 120} for i in range(4)]
                     + [{"lineId": f"m{i}", "requiredTaskIds": ["MATCHED"], "deadlineMin": 120} for i in range(3)])


def test_cpsat_scenario_c_matches_ts_solver():
    r = solve(scenario_c("DETERMINISTIC"))
    assert r["status"] == "OPTIMAL"
    assert len(r["coveredLineIds"]) == 7
    assert r["minutesUsed"] == 12


def test_cpsat_respects_safety_and_qualification():
    inp = scenario_c("DETERMINISTIC")
    inp.tasks[1].safetyEligible = False
    inp.tasks[2].requiredQualification = "REACH_TRUCK"
    r = solve(inp)
    assert [s["taskId"] for s in r["schedule"]] == []
    reasons = {o["taskId"]: o["reason"] for o in r["omitted"]}
    assert reasons["GAP3"] == "SAFETY_INELIGIBLE" and reasons["MATCHED"] == "NO_QUALIFIED_WORKER"


def mid_shift(deadline):
    t = lambda i: {"id": i, "skuId": i, "locationId": "L" + i, "durationMins": 5, "safetyClass": "FLOOR", "preferredWorkerId": "W2"}
    return PlanInput(contractVersion="1", policy="DETERMINISTIC", budgetMins=20,
                     workers=[{"id": "W1", "shiftMins": 60}, {"id": "W2", "shiftMins": 60, "availableFromMin": 0}],
                     tasks=[t("A"), t("B")],
                     lines=[{"lineId": "a", "requiredTaskIds": ["A"], "deadlineMin": deadline}, {"lineId": "b", "requiredTaskIds": ["B"], "deadlineMin": deadline}])


def test_cpsat_mid_shift_committed_minutes_and_stability():
    # Committed minutes: nothing for W1 may start before minute 50.
    inp = mid_shift(58)
    inp.workers[0].availableFromMin = 50
    r = solve(inp)
    assert all(s["startMin"] >= 50 for s in r["schedule"] if s["workerId"] == "W1")
    # Stability: both counts stay with W2, who holds them, when that loses no line...
    r = solve(mid_shift(30))
    assert len(r["coveredLineIds"]) == 2 and {s["workerId"] for s in r["schedule"]} == {"W2"}
    # ...and one moves when keeping both would lose a line.
    r = solve(mid_shift(6))
    assert len(r["coveredLineIds"]) == 2 and {s["workerId"] for s in r["schedule"]} == {"W1", "W2"}


def test_cpsat_same_input_same_schedule():
    a, b = solve(mid_shift(30)), solve(mid_shift(30))
    assert a["schedule"] == b["schedule"]


def test_api_requires_token():
    from app.main import app

    c = TestClient(app)
    assert c.get("/health").status_code == 200
    assert c.post("/v1/plan", json={}).status_code == 401
