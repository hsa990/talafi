"""Model registry + inference. Artifacts are verified against manifest checksums before loading.
Logistic regression is stored as plain JSON parameters (no pickle). CatBoost uses its native .cbm format.
Only artifacts produced by app.ml.train in this repository are loaded; never user-supplied files."""
from __future__ import annotations

import hashlib
import json
import math
import os
from typing import Dict, List, Optional

import numpy as np

from ..features import FEATURE_CONTRACT_VERSION, FEATURES, PositionHistory, compute, data_quality, rule_score

MODELS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "models")
ACTIVE = os.environ.get("TALAFI_MODEL_VERSION", "talafi-predict-v1")


class ModelUnavailable(Exception):
    pass


def _sha(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for c in iter(lambda: f.read(1 << 16), b""):
            h.update(c)
    return h.hexdigest()


class Predictor:
    def __init__(self, version: str = ACTIVE):
        d = os.path.join(MODELS_DIR, version)
        mpath = os.path.join(d, "manifest.json")
        if not os.path.exists(mpath):
            raise ModelUnavailable(f"model {version} not trained")
        with open(mpath) as f:
            self.manifest = json.load(f)
        for fn, digest in self.manifest["checksums"].items():
            if _sha(os.path.join(d, fn)) != digest:
                raise ModelUnavailable(f"checksum mismatch for {fn}")
        if self.manifest["feature_contract"] != FEATURE_CONTRACT_VERSION or self.manifest["features"] != FEATURES:
            raise ModelUnavailable("feature contract mismatch between model and service")
        with open(os.path.join(d, "metrics.json")) as f:
            self.metrics = json.load(f)
        with open(os.path.join(d, "calibration.json")) as f:
            cal = json.load(f)
        self.algorithm = self.manifest["selected_algorithm"]
        self.cal = cal[self.algorithm]
        with open(os.path.join(d, "logreg.json")) as f:
            self.lr = json.load(f)
        self.cb = None
        if self.algorithm == "catboost":
            from catboost import CatBoostClassifier

            self.cb = CatBoostClassifier()
            self.cb.load_model(os.path.join(d, "catboost.cbm"))
        self.version = self.manifest["version"]
        # Calibration is only claimed if the test Brier beats the prevalence baseline.
        t = self.metrics["test"]
        self.calibrated = t["brier"] < t["brier_prevalence_baseline"]

    def _raw(self, X: np.ndarray) -> np.ndarray:
        if self.cb is not None:
            return self.cb.predict_proba(X)[:, 1]
        z = ((X - np.array(self.lr["mean"])) / np.array(self.lr["scale"])) @ np.array(self.lr["coef"]) + self.lr["intercept"]
        return 1.0 / (1.0 + np.exp(-z))

    def _calibrate(self, raw: np.ndarray) -> np.ndarray:
        z = np.log(np.clip(raw, 1e-6, 1 - 1e-6) / np.clip(1 - raw, 1e-6, 1))
        return 1.0 / (1.0 + np.exp(-(self.cal["a"] * z + self.cal["b"])))

    def _explain(self, X: np.ndarray) -> List[List[Dict]]:
        if self.cb is not None:
            from catboost import Pool

            sv = self.cb.get_feature_importance(Pool(X), type="ShapValues")
            contrib = sv[:, :-1]
        else:
            contrib = ((X - np.array(self.lr["mean"])) / np.array(self.lr["scale"])) * np.array(self.lr["coef"])
        out = []
        for i in range(X.shape[0]):
            order = np.argsort(-np.abs(contrib[i]))[:6]
            out.append([{"feature": FEATURES[j], "value": float(X[i, j]), "contribution_log_odds": float(contrib[i, j])} for j in order])
        return out

    def predict(self, histories: List[PositionHistory]) -> List[Dict]:
        feats = [compute(h) for h in histories]
        X = np.array([[f[k] for k in FEATURES] for f in feats], dtype=float)
        if X.size == 0:
            return []
        p = self._calibrate(self._raw(X))
        expl = self._explain(X)
        return [
            {
                "score": float(p[i]),
                "rule_score": rule_score(feats[i]),
                "features": feats[i],
                "explanation": {"method": "linear_contributions" if self.cb is None else "catboost_shap", "top": expl[i]},
                "data_quality": data_quality(histories[i]),
            }
            for i in range(len(histories))
        ]


_cached: Optional[Predictor] = None


def get_predictor() -> Predictor:
    global _cached
    if _cached is None:
        _cached = Predictor()
    return _cached
