"""Synthetic DC world: one mechanism set shared by model training, TALAFI Lab and demo fixtures.

Latent physical truth (`Position.true`) is kept separate from records (`Position.rec`, ERP postings).
Policies never receive this object; they receive `Observation` (see observe()), which has no truth.

Randomness uses common random numbers: every exogenous draw is keyed by (seed, stream, entity, day),
so receipts, demand, damage, posting lags and pick errors are identical across policies that share a
seed, regardless of what each policy does. Endogenous outcomes (count error, search success) are keyed
by (seed, action, position, day) so the same action on the same day has the same outcome everywhere.
"""
from __future__ import annotations

import copy
import hashlib
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np

from .features import DAY, HistCount, HistEvent, PositionHistory

CATEGORIES = [
    # (category, fragility, cost range halalas, en, ar)
    ("Bookcases", 0.6, (19_900, 59_900)),
    ("Sofas", 1.0, (149_900, 449_900)),
    ("Chairs", 0.5, (9_900, 49_900)),
    ("Tables", 0.8, (29_900, 129_900)),
    ("Wardrobes", 0.9, (69_900, 249_900)),
    ("Beds", 0.7, (59_900, 199_900)),
    ("Lighting", 1.4, (4_900, 29_900)),
    ("Textiles", 0.2, (2_900, 14_900)),
    ("Kitchen storage", 0.9, (7_900, 39_900)),
    ("Desks", 0.7, (24_900, 99_900)),
]

REGIMES: Dict[str, Dict[str, float]] = {
    "normal": {},
    "peak": {"demand_mult": 2.0},
    "damage": {"damage_mult": 3.0},
    "delayed_posting": {"lag_mult": 8.0, "miss_mult": 4.0},
    "misplaced": {"misplace_mult": 4.0},
    # Low signal: discrepancies arrive uniformly at random (not linked to movement/traits) and lost
    # units can never be found — a regime where neither ML nor search should be able to help much.
    "low_signal": {"low_signal": 1.0},
}


@dataclass
class Params:
    n_skus: int = 60
    demand_mult: float = 1.0
    damage_mult: float = 1.0
    lag_mult: float = 1.0
    miss_mult: float = 1.0
    misplace_mult: float = 1.0
    low_signal: float = 0.0
    p_recv_miscount: float = 0.03
    p_pick_overpick: float = 0.02
    p_misplace: float = 0.02
    p_post_miss: float = 0.003
    p_post_dup: float = 0.003
    p_count_error: float = 0.03
    p_search_find: float = 0.55

    @staticmethod
    def for_regime(name: str, **kw) -> "Params":
        p = Params(**kw)
        for k, v in REGIMES[name].items():
            setattr(p, k, v)
        return p


def key_rng(seed: int, *parts) -> np.random.Generator:
    """Keyed generator: same key -> same draws, independent of call order elsewhere."""
    h = hashlib.sha256(("|".join([str(seed)] + [str(p) for p in parts])).encode()).digest()
    return np.random.default_rng(int.from_bytes(h[:8], "little"))


@dataclass
class Loc:
    code: str
    zone_kind: str  # PICK / BULK
    level: int
    safety_class: str  # FLOOR / UPPER_RACK / LIVE_AISLE
    travel_mins: int


@dataclass
class Sku:
    idx: int
    code: str
    category: str
    abc: str
    daily_demand: float
    fragility: float
    cost: int
    positions: List[int] = field(default_factory=list)


@dataclass
class Position:
    idx: int
    sku: int
    loc: Loc
    rec: int
    true: int
    events: List[Tuple[float, str, int, Optional[float]]] = field(default_factory=list)  # t,type,qty,lag
    counts: List[Tuple[float, bool, int, int]] = field(default_factory=list)  # t,disc,observed,rec


@dataclass
class OrderLine:
    id: str
    sku: int
    qty: int
    created: float
    pick_at: float
    deadline: float


class World:
    def __init__(self, seed: int, params: Params, epoch_label: str = "w"):
        self.seed = seed
        self.p = params
        self.label = epoch_label
        self.t = 0.0
        self.day = 0
        self.skus: List[Sku] = []
        self.pos: List[Position] = []
        self.erp: Dict[int, int] = {}
        self.pending_posts: List[Tuple[float, int, int]] = []  # due_t, sku, qty
        self.unposted: Dict[int, int] = {}
        self.lost: Dict[int, int] = {}  # misplaced units of a SKU not at any recorded position
        self.quarantine: List[Tuple[float, int, int]] = []  # release_t, position, qty
        self.open_lines: List[OrderLine] = []
        self.next_line = 0
        self.log_dispatch: List[dict] = []
        self.adjustments: List[Tuple[float, int, int]] = []  # t, sku, qty
        self.dup_events = set()  # (position, event index) that were posted twice to ERP
        self.initial_erp: Dict[int, int] = {}
        self._build()

    # ---------- layout ----------
    def _build(self):
        rng = key_rng(self.seed, "layout")
        n = self.p.n_skus
        for i in range(n):
            cat, frag, (lo, hi) = CATEGORIES[i % len(CATEGORIES)]
            u = rng.random()
            abc = "A" if u < 0.2 else ("B" if u < 0.5 else "C")
            dd = {"A": 3.0, "B": 1.2, "C": 0.4}[abc] * (0.6 + 0.8 * rng.random())
            cost = int(rng.integers(lo // 100, hi // 100)) * 100
            sku = Sku(i, f"SKU-{40100 + i * 7}", cat, abc, dd, frag, cost)
            self.skus.append(sku)
            n_pos = 1 + int(rng.random() < 0.6) + int(rng.random() < 0.25)
            for j in range(n_pos):
                if j == 0:
                    live = rng.random() < 0.15
                    loc = Loc(f"A-{(i % 24) + 1:02d}-{(i // 24) + 1:02d}", "PICK", int(rng.integers(0, 2)), "LIVE_AISLE" if live else "FLOOR", int(rng.integers(2, 5)))
                else:
                    level = int(rng.integers(1, 6))
                    loc = Loc(f"B-{(i * 3 + j) % 30 + 1:02d}-{level}", "BULK", level, "UPPER_RACK" if level >= 3 else "FLOOR", int(rng.integers(3, 7)))
                start = int(max(3, round(dd * 2.2 * (6 if j == 0 else 10) * (0.7 + 0.6 * rng.random()))))
                p = Position(len(self.pos), i, loc, start, start)
                sku.positions.append(p.idx)
                self.pos.append(p)
            self.erp[i] = sum(self.pos[k].rec for k in sku.positions)
            self.initial_erp[i] = self.erp[i]
            self.unposted[i] = 0
            self.lost[i] = 0

    # ---------- recording helpers ----------
    def _record(self, pos: Position, typ: str, qty: int, postable: bool, key: str):
        lag: Optional[float] = None
        if postable:
            r = key_rng(self.seed, "post", key)
            miss = r.random() < self.p.p_post_miss * self.p.miss_mult
            if not miss:
                lag = float(r.lognormal(np.log(90.0), 0.8) * self.p.lag_mult)
                self.pending_posts.append((self.t + lag, pos.sku, qty))
                if r.random() < self.p.p_post_dup:
                    self.pending_posts.append((self.t + lag + 5.0, pos.sku, qty))  # duplicate posting
                    self.dup_events.add((pos.idx, len(pos.events)))
            else:
                self.unposted[pos.sku] += 1
        pos.rec += qty
        pos.events.append((self.t, typ, qty, lag))

    def _flush_posts(self):
        keep = []
        for due, sku, qty in self.pending_posts:
            if due <= self.t:
                self.erp[sku] += qty
            else:
                keep.append((due, sku, qty))
        self.pending_posts = keep

    # ---------- daily exogenous process ----------
    def advance_day(self, policy=None, budget_mins: int = 0, audit_mins: int = 0, hook=None) -> dict:
        """Simulate one day. `policy(obs, budget)` returns position indices to verify at 08:00."""
        d = self.day
        base = d * DAY
        stats = {"day": d, "verified": [], "found": [], "pre_pick_detections": 0, "recovered_units": 0, "lines": []}
        # 00:30 receipts (exogenous schedule), returns release, damage
        self.t = base + 30
        for s in self.skus:
            r = key_rng(self.seed, "recv", s.idx, d)
            period = {"A": 3, "B": 5, "C": 9}[s.abc]
            if (d + s.idx) % period == 0:
                units_per_line = 2.5 if s.abc == "A" else 2.0
                q = max(1, int(round(s.daily_demand * units_per_line * period * self.p.demand_mult * (1.0 + 0.4 * r.random()))))
                target = self.pos[s.positions[-1]]
                true_q = q
                if self.p.low_signal == 0 and r.random() < self.p.p_recv_miscount:
                    true_q = max(0, q + int(r.choice([-2, -1, 1])))
                target.true += true_q
                self._record(target, "RECEIPT", q, True, f"recv{d}-{s.idx}")
                # misplacement at put-away: some units go elsewhere
                if self.p.low_signal == 0 and r.random() < self.p.p_misplace * self.p.misplace_mult and target.true > 0:
                    k = int(min(target.true, 1 + r.integers(0, 3)))
                    target.true -= k
                    sib = [i for i in s.positions if i != target.idx]
                    if sib and r.random() < 0.5:
                        self.pos[sib[0]].true += k
                    else:
                        self.lost[s.idx] += k
            # returns -> quarantine, released after inspection (recorded MOVE into sellable)
            if r.random() < 0.03 * self.p.demand_mult:
                pos = self.pos[s.positions[0]]
                self.quarantine.append((base + 2 * DAY + 600, pos.idx, 1))
        for rel_t, pidx, q in list(self.quarantine):
            if rel_t <= base + DAY and rel_t > base:
                pos = self.pos[pidx]
                pos.true += q
                self._record(pos, "RETURN", q, True, f"ret{d}-{pidx}")
                self.quarantine.remove((rel_t, pidx, q))
        for pos in self.pos:
            r = key_rng(self.seed, "dmg", pos.idx, d)
            frag = self.skus[pos.sku].fragility
            p_dmg = 0.003 * frag * self.p.damage_mult
            if self.p.low_signal:
                p_dmg = 0.006  # uniform, uninformative
            if r.random() < p_dmg and pos.true > 0:
                k = int(min(pos.true, 1 + r.integers(0, 2)))
                pos.true -= k
                if r.random() < 0.45 and not self.p.low_signal:
                    self._record(pos, "DAMAGE", -k, True, f"dmg{d}-{pos.idx}")
        # demand for this day (exogenous): lines picked next day 14:00, deadline +48h
        for s in self.skus:
            r = key_rng(self.seed, "dem", s.idx, d)
            n = int(r.poisson(s.daily_demand * self.p.demand_mult))
            for j in range(n):
                q = int(1 + r.integers(0, 3)) if s.abc != "A" else int(1 + r.integers(0, 4))
                lid = f"{self.label}-{d}-{s.idx}-{j}"
                self.open_lines.append(OrderLine(lid, s.idx, q, base + 600, base + DAY + 840, base + 2 * DAY + 600))
        # 07:00 replenish pick faces from bulk by record (endogenous, recorded MOVE)
        self.t = base + 420
        for s in self.skus:
            if len(s.positions) < 2:
                continue
            pick, bulk = self.pos[s.positions[0]], self.pos[s.positions[1]]
            need = int(round(s.daily_demand * 2.2 * 3)) - pick.rec
            if need > 0 and bulk.rec > 0:
                q = min(need, bulk.rec)
                moved = min(q, bulk.true)
                bulk.true -= moved
                pick.true += moved
                self._record(bulk, "MOVE_OUT", -q, False, f"mv{d}-{s.idx}")
                self._record(pick, "MOVE_IN", q, False, f"mi{d}-{s.idx}")
        self._flush_posts()
        # 08:00 verification window
        self.t = base + 480
        due_today = [l for l in self.open_lines if base <= l.pick_at < base + DAY]
        due_positions = set()
        for l in due_today:
            for pidx, _ in self.allocate(l.sku, l.qty):
                due_positions.add(pidx)
        chosen: List[int] = []
        audit: List[int] = []
        if audit_mins > 0:
            audit = self.random_audit(audit_mins)
            chosen += audit
        obs = observe(self) if (policy is not None and budget_mins > 0) or hook else None
        if policy is not None and budget_mins > 0:
            chosen += [p for p in policy(obs, budget_mins) if p not in chosen]
        if hook:
            hook(obs, chosen, set(audit))
        for pidx in chosen:
            found = self.verify(pidx, investigate=True)
            stats["verified"].append(pidx)
            if found is not None:
                stats["found"].append(pidx)
                if pidx in due_positions:
                    stats["pre_pick_detections"] += 1
                stats["recovered_units"] += found
        # 14:00 picking of lines due today
        self.t = base + 840
        for l in due_today:
            shipped = 0
            for pidx, q in self.allocate(l.sku, l.qty):
                pos = self.pos[pidx]
                got = min(q, max(0, pos.true))
                r = key_rng(self.seed, "pickerr", l.id, pidx)
                over = 1 if (self.p.low_signal == 0 and got == q and pos.true > q and r.random() < self.p.p_pick_overpick) else 0
                pos.true -= got + over
                self._record(pos, "PICK", -q, True, f"pk{l.id}-{pidx}")
                if got < q:  # short discovered at picking -> WMS short-pick adjustment
                    # the short-picked position is effectively counted: record aligns to what was there
                    pos.counts.append((self.t, True, pos.true, pos.rec))
                    if pos.true != pos.rec:
                        self._record(pos, "ADJUSTMENT", pos.true - pos.rec, True, f"sp{l.id}-{pidx}")
                shipped += got
            out = {"line": l.id, "sku": l.sku, "qty": l.qty, "shipped": shipped, "short": l.qty - shipped, "deadline": l.deadline}
            self.log_dispatch.append(out)
            stats["lines"].append(out)
        self.open_lines = [l for l in self.open_lines if l.pick_at >= base + DAY]
        self.day += 1
        self.t = self.day * DAY
        self._flush_posts()
        return stats

    def allocate(self, sku: int, qty: int) -> List[Tuple[int, int]]:
        """Deterministic allocation by record: pick face first, then bulk by recorded quantity."""
        out, left = [], qty
        positions = sorted(self.skus[sku].positions, key=lambda i: (self.pos[i].loc.zone_kind != "PICK", -self.pos[i].rec, i))
        for i in positions:
            if left <= 0:
                break
            q = min(left, max(0, self.pos[i].rec))
            if q > 0:
                out.append((i, q))
                left -= q
        if left > 0:
            out.append((positions[0], left))  # allocate remainder against pick face (records exhausted)
        # merge
        merged: Dict[int, int] = {}
        for i, q in out:
            merged[i] = merged.get(i, 0) + q
        return list(merged.items())

    def verify(self, pidx: int, investigate: bool) -> Optional[int]:
        """Blind count at a position. Returns recovered units if discrepancy found, else None."""
        pos = self.pos[pidx]
        r = key_rng(self.seed, "count", pidx, self.day)
        observed = pos.true
        if r.random() < self.p.p_count_error:
            observed = max(0, pos.true + int(r.choice([-1, 1])))
        disc = observed != pos.rec
        pos.counts.append((self.t, disc, observed, pos.rec))
        recovered = 0
        if disc:
            delta = observed - pos.rec
            self._record(pos, "ADJUSTMENT", delta, True, f"adj{self.day}-{pidx}")
            self.adjustments.append((self.t, pos.sku, delta))
            # investigation: search for misplaced units of this SKU
            if investigate and self.lost[pos.sku] > 0 and r.random() < self.p.p_search_find:
                k = self.lost[pos.sku]
                self.lost[pos.sku] = 0
                pos.true += k
                self._record(pos, "ADJUSTMENT", k, True, f"found{self.day}-{pidx}")
                recovered = k
            return recovered
        return None

    def random_audit(self, minutes: int) -> List[int]:
        r = key_rng(self.seed, "audit", self.day)
        order = list(r.permutation(len(self.pos)))
        out, used = [], 0
        for i in order:
            d = task_minutes(self.pos[int(i)])
            if used + d > minutes:
                continue
            out.append(int(i))
            used += d
        return out

    def warmup(self, days: int, background_counts_mins: int = 60, audit_mins: int = 20, policy=None, hook=None):
        """Run history with a background cycle-count programme (ABC rotation) plus random audits."""
        pol = policy or abc_policy
        for _ in range(days):
            self.advance_day(pol, background_counts_mins, audit_mins, hook=hook)

    def clone(self) -> "World":
        return copy.deepcopy(self)


def task_minutes(pos: Position) -> int:
    return pos.loc.travel_mins + 4 + (3 if pos.loc.safety_class == "UPPER_RACK" else 0)


# ---------- observation (no latent truth) ----------
@dataclass
class ObsPosition:
    idx: int
    sku: int
    loc: Loc
    rec: int
    events: list
    counts: list  # (t, discrepant) only — observed counts, no truth


@dataclass
class Observation:
    t: float
    day: int
    positions: List[ObsPosition]
    skus: List[Sku]
    erp: Dict[int, int]
    unposted: Dict[int, int]
    due_lines: List[OrderLine]
    allocations: Dict[str, List[Tuple[int, int]]]


def observe(w: World) -> Observation:
    base = w.day * DAY
    due = [l for l in w.open_lines if base <= l.pick_at < base + DAY]
    return Observation(
        t=w.t,
        day=w.day,
        positions=[ObsPosition(p.idx, p.sku, p.loc, p.rec, list(p.events), [(c[0], c[1]) for c in p.counts]) for p in w.pos],
        skus=w.skus,
        erp=dict(w.erp),
        unposted=dict(w.unposted),
        due_lines=due,
        allocations={l.id: w.allocate(l.sku, l.qty) for l in due},
    )


def history_for(obs: Observation, pidx: int, demand_48h: Optional[int] = None) -> PositionHistory:
    p = obs.positions[pidx]
    sku = obs.skus[p.sku]
    wms_sku = sum(obs.positions[i].rec for i in sku.positions)
    if demand_48h is None:
        demand_48h = sum(q for lid, al in obs.allocations.items() for (i, q) in al if i == pidx)
    sib_counts = [HistCount(t=t, discrepant=dsc) for i in sku.positions if i != pidx for (t, dsc) in obs.positions[i].counts]
    return PositionHistory(
        as_of=obs.t,
        level=p.loc.level,
        safety_class=p.loc.safety_class,
        zone_kind=p.loc.zone_kind,
        abc_class=sku.abc,
        recorded_qty=p.rec,
        erp_sku_qty=obs.erp[p.sku],
        wms_sku_qty=wms_sku,
        sku_positions=len(sku.positions),
        upcoming_demand_48h=int(demand_48h),
        events=[HistEvent(t=t, type=typ, qty=q, posted_lag_mins=lag) for (t, typ, q, lag) in p.events[-400:]],
        counts=[HistCount(t=t, discrepant=dsc) for (t, dsc) in p.counts],
        sku_counts=sib_counts,
        sku_unposted_events=obs.unposted[p.sku],
    )


def abc_policy(obs: Observation, budget: int) -> List[int]:
    """Background cycle counting: A items more often; rotate by days since last count."""
    w = {"A": 3.0, "B": 1.5, "C": 1.0}

    def prio(p: ObsPosition):
        last = p.counts[-1][0] if p.counts else -1e9
        return -(obs.t - last) * w[obs.skus[p.sku].abc]

    out, used = [], 0
    for p in sorted(obs.positions, key=lambda p: (prio(p), p.idx)):
        d = task_minutes_obs(p)
        if used + d > budget:
            continue
        out.append(p.idx)
        used += d
    return out


def task_minutes_obs(p: ObsPosition) -> int:
    return p.loc.travel_mins + 4 + (3 if p.loc.safety_class == "UPPER_RACK" else 0)
