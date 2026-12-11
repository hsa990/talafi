"""Produce the saved (precomputed) Lab experiment for offline judging.
Run: .venv/bin/python -m app.simulator.run_saved   (writes artifacts/lab/saved-run-v1.json)"""
from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone

from ..ml.model import get_predictor
from .lab import POLICIES, experiment

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "artifacts", "lab", "saved-run-v1.json")


def main():
    t0 = time.time()
    pr = get_predictor()
    out = {"kind": "SAVED_RUN", "generated_at": datetime.now(timezone.utc).isoformat(), "model_version": pr.version, "experiments": {}}
    # Primary comparison: normal regime, 20 independent seeds.
    out["experiments"]["normal"] = experiment(list(range(5001, 5021)), "normal", 14, 90, 20, POLICIES, pr)
    for regime in ("peak", "damage", "delayed_posting", "misplaced", "low_signal"):
        out["experiments"][regime] = experiment(list(range(6001, 6011)), regime, 14, 90, 20, ["NONE", "LARGEST_GAP", "DETERMINISTIC", "ML_ENHANCED"], pr)
    # Budget sensitivity for the ablation pair.
    out["budget_sensitivity"] = {}
    for b in (45, 90, 180):
        out["budget_sensitivity"][str(b)] = experiment(list(range(7001, 7011)), "normal", 14, b, 20, ["NONE", "DETERMINISTIC", "ML_ENHANCED"], pr)
    out["seconds"] = round(time.time() - t0, 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1)
    print("wrote", os.path.abspath(OUT), out["seconds"], "s")


if __name__ == "__main__":
    main()
