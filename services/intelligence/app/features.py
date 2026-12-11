"""Feature contract v1 for TALAFI Predict.

One implementation is used for training (simulator histories), Lab policies and live inference
(histories sent by the web app). Features use only information observable at `as_of`:
recorded events, ERP postings, past count outcomes, location/SKU traits and committed demand.
Excluded by construction: any count/correction/dispatch outcome after as_of, latent truth,
seeds and identifiers.
"""
from __future__ import annotations

import math
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

FEATURE_CONTRACT_VERSION = "talafi-features-v1"
DAY = 1440.0


class HistEvent(BaseModel):
    t: float  # minutes since a common epoch
    type: str  # RECEIPT PICK MOVE_IN MOVE_OUT DAMAGE RETURN ADJUSTMENT
    qty: int  # signed effect on the recorded on-hand at this position
    posted_lag_mins: Optional[float] = None  # ERP posting lag; None = not (yet) posted or not postable


class HistCount(BaseModel):
    t: float
    # |observed - recorded| >= materiality at that past count. None = recorded qty unknown (e.g. imported
    # history without book quantity): the count still proves recency but is excluded from discrepancy rates.
    discrepant: Optional[bool] = None


class PositionHistory(BaseModel):
    as_of: float
    level: int = Field(ge=0, le=10)
    safety_class: str  # FLOOR UPPER_RACK LIVE_AISLE
    zone_kind: str  # PICK BULK
    abc_class: str  # A B C
    recorded_qty: int
    erp_sku_qty: Optional[int] = None  # None = ERP not comparable / missing
    wms_sku_qty: Optional[int] = None
    sku_positions: int = 1
    upcoming_demand_48h: int = 0
    events: List[HistEvent] = []
    counts: List[HistCount] = []
    sku_counts: List[HistCount] = []  # counts at other positions of the same SKU
    sku_unposted_events: int = 0


FEATURES: List[str] = [
    "days_since_last_count",
    "never_counted",
    "position_count_n",
    "position_disc_rate",
    "last_count_discrepant",
    "sku_disc_rate",
    "sku_count_n",
    "picks_7d",
    "picks_30d",
    "pick_units_30d",
    "receipts_30d",
    "moves_30d",
    "adjustments_90d",
    "damages_90d",
    "returns_30d",
    "net_move_volatility_30d",
    "mean_post_lag_h_30d",
    "unposted_30d",
    "sku_unposted_events",
    "erp_wms_gap_abs",
    "erp_missing",
    "recorded_qty",
    "demand_48h",
    "demand_to_record_ratio",
    "level",
    "is_upper_rack",
    "is_live_aisle",
    "is_bulk_zone",
    "abc_a",
    "abc_c",
    "sku_positions",
]

MISSING_DAYS_CAP = 120.0


def compute(h: PositionHistory) -> Dict[str, float]:
    t0 = h.as_of
    ev = [e for e in h.events if e.t < t0]  # strictly before the prediction cutoff
    cs = sorted([c for c in h.counts if c.t < t0], key=lambda c: c.t)
    scs = [c for c in h.sku_counts if c.t < t0]

    def window(days: float):
        return [e for e in ev if e.t >= t0 - days * DAY]

    w7, w30, w90 = window(7), window(30), window(90)
    picks30 = [e for e in w30 if e.type == "PICK"]
    # daily net movement volatility (recorded), 30 days
    daily: Dict[int, int] = {}
    for e in w30:
        d = int((t0 - e.t) // DAY)
        daily[d] = daily.get(d, 0) + e.qty
    vals = [daily.get(d, 0) for d in range(30)]
    mean = sum(vals) / 30.0
    vol = math.sqrt(sum((v - mean) ** 2 for v in vals) / 30.0)
    lags = [e.posted_lag_mins for e in w30 if e.posted_lag_mins is not None]
    postable = [e for e in w30 if e.type in ("RECEIPT", "PICK", "DAMAGE", "ADJUSTMENT", "RETURN")]
    unposted = [e for e in postable if e.posted_lag_mins is None or e.t + e.posted_lag_mins > t0]

    last = cs[-1] if cs else None
    days_since = (t0 - last.t) / DAY if last else MISSING_DAYS_CAP
    erp_missing = h.erp_sku_qty is None or h.wms_sku_qty is None
    gap = abs(h.erp_sku_qty - h.wms_sku_qty) if not erp_missing else 0.0  # paired with erp_missing flag
    return {
        "days_since_last_count": min(days_since, MISSING_DAYS_CAP),
        "never_counted": 0.0 if cs else 1.0,
        "position_count_n": float(len(cs)),
        # Smoothed rates (Beta(1,9) prior ~10%) so an unseen position is not read as a 0% rate.
        "position_disc_rate": (sum(1 for c in cs if c.discrepant) + 1.0) / (sum(1 for c in cs if c.discrepant is not None) + 10.0),
        "last_count_discrepant": 1.0 if (last and last.discrepant) else 0.0,
        "sku_disc_rate": (sum(1 for c in scs if c.discrepant) + 1.0) / (sum(1 for c in scs if c.discrepant is not None) + 10.0),
        "sku_count_n": float(len(scs)),
        "picks_7d": float(sum(1 for e in w7 if e.type == "PICK")),
        "picks_30d": float(len(picks30)),
        "pick_units_30d": float(sum(-e.qty for e in picks30)),
        "receipts_30d": float(sum(1 for e in w30 if e.type == "RECEIPT")),
        "moves_30d": float(sum(1 for e in w30 if e.type in ("MOVE_IN", "MOVE_OUT"))),
        "adjustments_90d": float(sum(1 for e in w90 if e.type == "ADJUSTMENT")),
        "damages_90d": float(sum(1 for e in w90 if e.type == "DAMAGE")),
        "returns_30d": float(sum(1 for e in w30 if e.type == "RETURN")),
        "net_move_volatility_30d": vol,
        "mean_post_lag_h_30d": (sum(lags) / len(lags) / 60.0) if lags else 0.0,
        "unposted_30d": float(len(unposted)),
        "sku_unposted_events": float(h.sku_unposted_events),
        "erp_wms_gap_abs": float(gap),
        "erp_missing": 1.0 if erp_missing else 0.0,
        "recorded_qty": float(h.recorded_qty),
        "demand_48h": float(h.upcoming_demand_48h),
        "demand_to_record_ratio": float(h.upcoming_demand_48h) / max(1.0, float(h.recorded_qty)),
        "level": float(h.level),
        "is_upper_rack": 1.0 if h.safety_class == "UPPER_RACK" else 0.0,
        "is_live_aisle": 1.0 if h.safety_class == "LIVE_AISLE" else 0.0,
        "is_bulk_zone": 1.0 if h.zone_kind == "BULK" else 0.0,
        "abc_a": 1.0 if h.abc_class == "A" else 0.0,
        "abc_c": 1.0 if h.abc_class == "C" else 0.0,
        "sku_positions": float(h.sku_positions),
    }


def data_quality(h: PositionHistory) -> Dict[str, object]:
    issues = []
    if h.erp_sku_qty is None:
        issues.append("ERP_NOT_COMPARABLE")
    if not h.counts:
        issues.append("NEVER_COUNTED")
    if h.counts and all(c.discrepant is None for c in h.counts):
        issues.append("COUNT_HISTORY_WITHOUT_BOOK_QTY")
    if not any(e.t >= h.as_of - 30 * DAY for e in h.events):
        issues.append("NO_EVENTS_30D")
    if any(e.t >= h.as_of for e in h.events) or any(c.t >= h.as_of for c in h.counts):
        issues.append("POST_CUTOFF_RECORDS_IGNORED")
    return {"issues": issues, "events": len(h.events), "counts": len(h.counts)}


def rule_score(f: Dict[str, float]) -> float:
    """Transparent deterministic uncertainty score (no ML). Mirrored in apps/web/lib/domain/rules.ts.
    0.4 if ERP/WMS disagree for the SKU, up to 0.3 for staleness (60 days), 0.2 if the last count was
    discrepant, 0.1 if postable events are unposted."""
    s = 0.0
    s += 0.4 if f["erp_wms_gap_abs"] > 0 else 0.0
    s += 0.3 * min(1.0, f["days_since_last_count"] / 60.0)
    s += 0.2 if f["last_count_discrepant"] > 0 else 0.0
    s += 0.1 if (f["unposted_30d"] > 0 or f["sku_unposted_events"] > 0) else 0.0
    return min(1.0, s)
