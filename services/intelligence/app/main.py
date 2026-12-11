"""TALAFI intelligence service (private). Called only by the web server with a shared bearer token.
Bind to 127.0.0.1 / a private network; never expose publicly."""
from __future__ import annotations

import hmac
import os
import time
import uuid
from typing import List, Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .features import FEATURE_CONTRACT_VERSION, FEATURES, PositionHistory
from .ml.model import ModelUnavailable, get_predictor
from .optimizer.cpsat import PlanInput, solve
from .simulator.lab import POLICIES, experiment


def _load_env():
    p = os.path.join(os.path.dirname(__file__), "..", ".env")
    if os.path.exists(p):
        for line in open(p):
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.strip().split("=", 1)
                os.environ.setdefault(k, v.strip().strip('"'))


_load_env()
TOKEN = os.environ.get("INTELLIGENCE_TOKEN", "")
MAX_BODY = 4 * 1024 * 1024

app = FastAPI(title="TALAFI intelligence", version="1.0.0", docs_url=None, redoc_url=None, openapi_url="/openapi.json")


@app.middleware("http")
async def limits(request: Request, call_next):
    rid = request.headers.get("x-request-id") or str(uuid.uuid4())
    cl = request.headers.get("content-length")
    if cl and int(cl) > MAX_BODY:
        return JSONResponse({"code": "PAYLOAD_TOO_LARGE", "message": "request body too large", "requestId": rid}, status_code=413)
    t = time.time()
    resp = await call_next(request)
    resp.headers["x-request-id"] = rid
    resp.headers["x-duration-ms"] = str(int((time.time() - t) * 1000))
    return resp


def auth(authorization: Optional[str] = Header(default=None)):
    if not TOKEN:
        raise HTTPException(503, detail={"code": "NOT_CONFIGURED", "message": "service token not configured"})
    if not authorization or not authorization.startswith("Bearer ") or not hmac.compare_digest(authorization[7:], TOKEN):
        raise HTTPException(401, detail={"code": "UNAUTHENTICATED", "message": "invalid service token"})


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    model = None
    try:
        model = get_predictor().version
    except ModelUnavailable as e:  # degraded, still serves planning/simulation (without ML policy)
        return {"status": "degraded", "model": None, "reason": str(e), "solver": "CPSAT"}
    return {"status": "ready", "model": model, "solver": "CPSAT", "featureContract": FEATURE_CONTRACT_VERSION}


@app.get("/v1/model", dependencies=[Depends(auth)])
def model_info():
    try:
        p = get_predictor()
    except ModelUnavailable as e:
        raise HTTPException(503, detail={"code": "MODEL_UNAVAILABLE", "message": str(e)})
    return {"manifest": p.manifest, "metrics": p.metrics, "calibrated": p.calibrated, "algorithm": p.algorithm}


class PredictRequest(BaseModel):
    featureContract: str
    histories: List[PositionHistory] = Field(max_length=3000)


@app.post("/v1/predict", dependencies=[Depends(auth)])
def predict(req: PredictRequest):
    if req.featureContract != FEATURE_CONTRACT_VERSION:
        raise HTTPException(409, detail={"code": "FEATURE_CONTRACT_MISMATCH", "message": f"service expects {FEATURE_CONTRACT_VERSION}"})
    try:
        p = get_predictor()
    except ModelUnavailable as e:
        raise HTTPException(503, detail={"code": "MODEL_UNAVAILABLE", "message": str(e)})
    return {"modelVersion": p.version, "algorithm": p.algorithm, "calibrated": p.calibrated, "featureContract": FEATURE_CONTRACT_VERSION,
            "features": FEATURES, "predictions": p.predict(req.histories)}


@app.post("/v1/plan", dependencies=[Depends(auth)])
def plan(inp: PlanInput):
    if len(inp.tasks) > 400 or len(inp.lines) > 2000:
        raise HTTPException(422, detail={"code": "PLAN_TOO_LARGE", "message": "limit 400 tasks / 2000 lines"})
    inp.timeLimitSec = min(inp.timeLimitSec or 5.0, 10.0)
    try:
        return solve(inp)
    except ValueError as e:
        raise HTTPException(409, detail={"code": "CONTRACT_MISMATCH", "message": str(e)})


class SimRequest(BaseModel):
    seeds: List[int] = Field(min_length=1, max_length=5)
    regime: Literal["normal", "peak", "damage", "delayed_posting", "misplaced", "low_signal"] = "normal"
    horizonDays: int = Field(default=7, ge=1, le=14)
    budgetMins: int = Field(default=90, ge=10, le=480)
    auditMins: int = Field(default=20, ge=0, le=120)
    policies: List[Literal["NONE", "RANDOM", "ABC", "LARGEST_GAP", "DETERMINISTIC", "ML_ENHANCED"]] = POLICIES


@app.post("/v1/simulate", dependencies=[Depends(auth)])
def simulate(req: SimRequest):
    """Bounded synchronous live run (max 5 seeds x 14 days). Larger experiments run offline (saved runs)."""
    predictor = None
    pols = list(dict.fromkeys(["NONE"] + list(req.policies)))
    if "ML_ENHANCED" in pols:
        try:
            predictor = get_predictor()
        except ModelUnavailable:
            pols = [p for p in pols if p != "ML_ENHANCED"]
    res = experiment(req.seeds, req.regime, req.horizonDays, req.budgetMins, req.auditMins, pols, predictor)
    res["kind"] = "LIVE_RUN"
    return res
