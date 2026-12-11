"""Train and evaluate TALAFI Predict on synthetic data.

Target: at a blind count, is |observed - recorded| >= 1 unit at that SKU-location (material discrepancy)?
Features are computed as-of 08:00 before the count from observable history only (features.py).

Splits (no leakage across positions or time):
  train      worlds 101-106, days 30-149 (counting programme: ABC rotation + random audits)
  validation worlds 101-106, days 150-179 (chronological holdout; model selection + calibration)
  test       worlds 201-203 (unseen layouts/positions), days 30-179, counting = random audits only,
             so test labels are an unbiased sample of positions (selective-label bias avoided).
Run: .venv/bin/python -m app.ml.train
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import time
from datetime import datetime, timezone
from typing import Dict, List

import numpy as np
from catboost import CatBoostClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ..features import FEATURE_CONTRACT_VERSION, FEATURES, compute, rule_score
from ..world import Params, World, history_for

MODEL_NAME = "talafi-predict"
MODEL_VERSION = "talafi-predict-v1"
DATASET_VERSION = "synthetic-world-v1"
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "models", MODEL_VERSION)
SEED = 20261211


def collect(seed: int, days: int, start_day: int, abc_mins: int, audit_mins: int, split_day: int = 10**9) -> List[dict]:
    w = World(seed, Params(), epoch_label=f"w{seed}")
    rows: List[dict] = []

    def hook(obs, chosen, audit_set):
        if obs is None or w.day < start_day:
            return
        for pidx in chosen:
            f = compute(history_for(obs, pidx))
            rows.append({"world": seed, "day": w.day, "pos": pidx, "random_audit": pidx in audit_set, "f": f,
                         "abc": obs.skus[obs.positions[pidx].sku].abc, "safety": obs.positions[pidx].loc.safety_class,
                         "zone": obs.positions[pidx].loc.zone_kind})

    from ..world import abc_policy

    for _ in range(days):
        n_before = len(rows)
        w.advance_day(abc_policy if abc_mins else None, abc_mins, audit_mins, hook=hook)
        # attach labels from the counts just made (verification happens at 08:00 of the day just simulated)
        for r in rows[n_before:]:
            c = [c for c in w.pos[r["pos"]].counts if abs(c[0] - (r["day"] * 1440 + 480)) < 1]
            r["y"] = int(c[-1][1]) if c else None
    return [r for r in rows if r.get("y") is not None]


def matrix(rows: List[dict]):
    X = np.array([[r["f"][k] for k in FEATURES] for r in rows], dtype=float)
    y = np.array([r["y"] for r in rows], dtype=int)
    return X, y


def platt_fit(raw: np.ndarray, y: np.ndarray):
    z = np.log(np.clip(raw, 1e-6, 1 - 1e-6) / np.clip(1 - raw, 1e-6, 1)).reshape(-1, 1)
    lr = LogisticRegression(C=1e6, max_iter=1000).fit(z, y)
    return float(lr.coef_[0][0]), float(lr.intercept_[0])


def platt_apply(raw: np.ndarray, a: float, b: float) -> np.ndarray:
    z = np.log(np.clip(raw, 1e-6, 1 - 1e-6) / np.clip(1 - raw, 1e-6, 1))
    return 1.0 / (1.0 + np.exp(-(a * z + b)))


def calib_table(p: np.ndarray, y: np.ndarray, bins: int = 10):
    edges = np.linspace(0, 1, bins + 1)
    out = []
    for i in range(bins):
        m = (p >= edges[i]) & (p < edges[i + 1] if i < bins - 1 else p <= edges[i + 1])
        if m.sum() == 0:
            continue
        out.append({"bin": f"{edges[i]:.1f}-{edges[i+1]:.1f}", "n": int(m.sum()), "mean_pred": float(p[m].mean()), "observed": float(y[m].mean())})
    return out


def at_budget(score: np.ndarray, y: np.ndarray, frac: float):
    k = max(1, int(round(len(score) * frac)))
    idx = np.argsort(-score, kind="stable")[:k]
    tp = int(y[idx].sum())
    return {"budget_fraction": frac, "k": k, "precision": tp / k, "recall": tp / max(1, int(y.sum())), "true_positives": tp}


def bootstrap_ap(y: np.ndarray, s_model: np.ndarray, s_base: np.ndarray, groups: np.ndarray, n: int = 300, seed: int = 0):
    """Cluster bootstrap over (world, position) groups: CI for AP and paired AP difference vs baseline."""
    rng = np.random.default_rng(seed)
    uniq = np.unique(groups)
    idx_by = {g: np.where(groups == g)[0] for g in uniq}
    aps, diffs = [], []
    for _ in range(n):
        pick = rng.choice(uniq, size=len(uniq), replace=True)
        idx = np.concatenate([idx_by[g] for g in pick])
        if y[idx].sum() == 0:
            continue
        a = average_precision_score(y[idx], s_model[idx])
        b = average_precision_score(y[idx], s_base[idx])
        aps.append(a)
        diffs.append(a - b)
    q = lambda v: [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))]
    return {"ap_ci95": q(aps), "ap_diff_vs_rules_ci95": q(diffs), "resamples": len(aps)}


def sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)
    train_val: List[dict] = []
    for s in range(101, 107):
        train_val += collect(s, 180, 30, abc_mins=60, audit_mins=20)
    train = [r for r in train_val if r["day"] < 150]
    val = [r for r in train_val if r["day"] >= 150]
    test: List[dict] = []
    for s in range(201, 204):
        test += collect(s, 180, 30, abc_mins=0, audit_mins=80)
    Xtr, ytr = matrix(train)
    Xva, yva = matrix(val)
    Xte, yte = matrix(test)

    lr = Pipeline([("scale", StandardScaler()), ("lr", LogisticRegression(C=0.5, class_weight="balanced", max_iter=3000))]).fit(Xtr, ytr)
    cb = CatBoostClassifier(iterations=500, depth=5, learning_rate=0.05, l2_leaf_reg=5, auto_class_weights="Balanced",
                            random_seed=SEED % 10000, verbose=0, allow_writing_files=False, thread_count=2)
    cb.fit(Xtr, ytr)
    cand = {
        "logistic_regression": lr.predict_proba(Xva)[:, 1],
        "catboost": cb.predict_proba(Xva)[:, 1],
    }
    val_ap = {k: float(average_precision_score(yva, v)) for k, v in cand.items()}
    selected = max(val_ap, key=lambda k: val_ap[k])
    a, b = platt_fit(cand[selected], yva)

    def predict_raw(name, X):
        return lr.predict_proba(X)[:, 1] if name == "logistic_regression" else cb.predict_proba(X)[:, 1]

    # ---- frozen: test evaluation ----
    raw_te = predict_raw(selected, Xte)
    p_te = platt_apply(raw_te, a, b)
    other = "catboost" if selected == "logistic_regression" else "logistic_regression"
    p_other = platt_apply(predict_raw(other, Xte), *platt_fit(cand[other], yva))
    f_te = [r["f"] for r in test]
    baselines = {
        "rules (deterministic)": np.array([rule_score(f) for f in f_te]),
        "days since last count": np.array([f["days_since_last_count"] for f in f_te]),
        "movement volume (30d units picked)": np.array([f["pick_units_30d"] for f in f_te]),
        "ERP-WMS gap": np.array([f["erp_wms_gap_abs"] for f in f_te]),
    }
    groups = np.array([f"{r['world']}-{r['pos']}" for r in test])
    metrics: Dict = {
        "model_version": MODEL_VERSION,
        "selected_algorithm": selected,
        "validation_pr_auc": val_ap,
        "calibration": {"method": "platt_on_validation", "a": a, "b": b},
        "data": {
            "train": {"n": int(len(ytr)), "positives": int(ytr.sum()), "prevalence": float(ytr.mean())},
            "validation": {"n": int(len(yva)), "positives": int(yva.sum()), "prevalence": float(yva.mean())},
            "test": {"n": int(len(yte)), "positives": int(yte.sum()), "prevalence": float(yte.mean()), "label_source": "random audits only (unbiased sample)"},
        },
        "test": {
            "pr_auc": float(average_precision_score(yte, p_te)),
            "roc_auc": float(roc_auc_score(yte, p_te)),
            "brier": float(brier_score_loss(yte, p_te)),
            "brier_prevalence_baseline": float(brier_score_loss(yte, np.full(len(yte), ytr.mean()))),
            "calibration_table": calib_table(p_te, yte),
            "at_budget": [at_budget(p_te, yte, fr) for fr in (0.05, 0.10, 0.20)],
            "other_candidate": {"algorithm": other, "pr_auc": float(average_precision_score(yte, p_other))},
            "baselines": {k: {"pr_auc": float(average_precision_score(yte, v)), "at_budget_10pct": at_budget(v + 1e-9 * np.arange(len(v))[::-1], yte, 0.10)} for k, v in baselines.items()},
            "uncertainty": bootstrap_ap(yte, p_te, baselines["rules (deterministic)"], groups),
            "subgroups": [],
        },
    }
    for name, key, vals in (("ABC class", "abc", ["A", "B", "C"]), ("Safety class", "safety", ["FLOOR", "UPPER_RACK", "LIVE_AISLE"]), ("Zone", "zone", ["PICK", "BULK"])):
        for v in vals:
            m = np.array([r[key] == v for r in test])
            n, pos = int(m.sum()), int(yte[m].sum())
            metrics["test"]["subgroups"].append({
                "group": name, "value": v, "n": n, "positives": pos,
                "pr_auc": float(average_precision_score(yte[m], p_te[m])) if pos >= 10 and pos < n else None,
                "note": None if pos >= 10 else "too few positives for a stable estimate",
            })

    # ---- artifacts ----
    cb_path = os.path.join(OUT_DIR, "catboost.cbm")
    cb.save_model(cb_path)
    lrm = lr.named_steps["lr"]
    sc = lr.named_steps["scale"]
    with open(os.path.join(OUT_DIR, "logreg.json"), "w") as f:
        json.dump({"features": FEATURES, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "coef": lrm.coef_[0].tolist(), "intercept": float(lrm.intercept_[0])}, f)
    # Platt params for both candidates (only the selected one is used for serving)
    a_o, b_o = platt_fit(cand[other], yva)
    with open(os.path.join(OUT_DIR, "calibration.json"), "w") as f:
        json.dump({selected: {"a": a, "b": b}, other: {"a": a_o, "b": b_o}}, f)
    with open(os.path.join(OUT_DIR, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=2)
    files = ["catboost.cbm", "logreg.json", "calibration.json", "metrics.json"]
    manifest = {
        "name": MODEL_NAME,
        "version": MODEL_VERSION,
        "selected_algorithm": selected,
        "feature_contract": FEATURE_CONTRACT_VERSION,
        "features": FEATURES,
        "dataset": DATASET_VERSION,
        "data_mode": "SYNTHETIC",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "training_seed": SEED,
        "world_seeds": {"train_val": list(range(101, 107)), "test": list(range(201, 204))},
        "materiality": "|observed - recorded| >= 1 unit at the SKU-location at count time",
        "checksums": {fn: sha256(os.path.join(OUT_DIR, fn)) for fn in files},
        "train_seconds": round(time.time() - t0, 1),
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
    write_model_card(manifest, metrics)
    print(json.dumps({"selected": selected, "val": val_ap, "test_pr_auc": metrics["test"]["pr_auc"],
                      "rules_pr_auc": metrics["test"]["baselines"]["rules (deterministic)"]["pr_auc"],
                      "prevalence": metrics["data"]["test"]["prevalence"], "n_test": len(yte), "secs": manifest["train_seconds"]}, indent=1))


def write_model_card(manifest: dict, m: dict):
    t = m["test"]
    lines = [
        f"# Model card — {manifest['version']}",
        "",
        "**Model trained on synthetic data — not validated for FLOW.**",
        "",
        f"- Task: binary classification of a material physical-vs-record discrepancy ({manifest['materiality']}) at a SKU-location, predicted at 08:00 before the count.",
        f"- Selected algorithm: {manifest['selected_algorithm']} (chosen on validation PR-AUC; Platt-calibrated on validation; frozen before test).",
        f"- Feature contract: {manifest['feature_contract']} ({len(manifest['features'])} features, as-of only).",
        f"- Data: {manifest['dataset']}; train/val worlds {manifest['world_seeds']['train_val']}, test worlds {manifest['world_seeds']['test']} (unseen positions, random-audit labels).",
        f"- Test n={m['data']['test']['n']}, positives={m['data']['test']['positives']}, prevalence={m['data']['test']['prevalence']:.3f}.",
        f"- Test PR-AUC {t['pr_auc']:.3f} (95% cluster-bootstrap CI {t['uncertainty']['ap_ci95'][0]:.3f}–{t['uncertainty']['ap_ci95'][1]:.3f}); ROC-AUC {t['roc_auc']:.3f}; Brier {t['brier']:.4f} vs prevalence baseline {t['brier_prevalence_baseline']:.4f}.",
        f"- Deterministic rules baseline PR-AUC {t['baselines']['rules (deterministic)']['pr_auc']:.3f}; paired difference CI {t['uncertainty']['ap_diff_vs_rules_ci95'][0]:+.3f} to {t['uncertainty']['ap_diff_vs_rules_ci95'][1]:+.3f}.",
        "",
        "## Intended use",
        "Rank uncertain positions for verification inside TALAFI Priority. Scores are association with past discrepancy patterns, not causes, not shortage probability, not recovery probability.",
        "",
        "## Limitations",
        "- Synthetic world mechanisms (miscounts, misplacement, unrecorded damage, posting lag) are assumptions; real FLOW behaviour is unknown.",
        "- Labels exist only for counted positions; real deployment needs an independent random audit stream to evaluate.",
        "- No online learning. Retraining requires new independent labels, drift checks and approval.",
        "- Calibration is valid only for the synthetic distribution it was fitted on.",
    ]
    with open(os.path.join(OUT_DIR, "model_card.md"), "w") as f:
        f.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
