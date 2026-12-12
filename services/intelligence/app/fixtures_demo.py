"""Deterministic demo fixture generator (synthetic only). Writes CSV exports in the formats TALAFI imports.

Background stock: synthetic world seed 407 (40 SKUs, zones A/B), 60 days of history up to the cutoff.
Scenarios A-H (case brief): hand-specified SKUs in mezzanine zone M with exact expected outcomes,
documented in manifest.json. Hidden physical truth goes to hidden_truth.json, which is NEVER imported.
Run: .venv/bin/python -m app.fixtures_demo
"""
from __future__ import annotations

import csv
import json
import os
from datetime import datetime, timedelta, timezone

from .world import Params, World

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "..", "fixtures", "demo")
EPOCH = datetime(2026, 10, 11, 21, 0, tzinfo=timezone.utc)  # 12 Oct 2026 00:00 Asia/Riyadh
CUTOFF = datetime(2026, 12, 10, 21, 0, tzinfo=timezone.utc)  # 11 Dec 2026 00:00 Asia/Riyadh
DEMO_NOW = datetime(2026, 12, 11, 5, 0, tzinfo=timezone.utc)  # 08:00 shift start
CLIENT = "CLT-A"

CAT_AR = {"Bookcases": "مكتبات", "Sofas": "كنب", "Chairs": "كراسي", "Tables": "طاولات", "Wardrobes": "خزائن ملابس", "Beds": "أسرّة",
          "Lighting": "إضاءة", "Textiles": "منسوجات", "Kitchen storage": "تخزين المطبخ", "Desks": "مكاتب"}
ITEMS = {
    "Bookcases": [("Bookcase 80×202 cm", "مكتبة 80×202 سم"), ("Shelving unit 77×147 cm", "وحدة أرفف 77×147 سم")],
    "Sofas": [("3-seat sofa", "كنبة ثلاثية"), ("2-seat sofa", "كنبة ثنائية"), ("Corner sofa", "كنبة زاوية")],
    "Chairs": [("Dining chair", "كرسي طعام"), ("Armchair", "كرسي بذراعين"), ("Office chair", "كرسي مكتب")],
    "Tables": [("Dining table 140×80 cm", "طاولة طعام 140×80 سم"), ("Coffee table", "طاولة قهوة"), ("Side table", "طاولة جانبية")],
    "Wardrobes": [("Wardrobe, 2 doors", "خزانة ملابس، بابان"), ("Wardrobe, 3 doors", "خزانة ملابس، 3 أبواب")],
    "Beds": [("Bed frame 160×200 cm", "هيكل سرير 160×200 سم"), ("Bed frame 90×200 cm", "هيكل سرير 90×200 سم")],
    "Lighting": [("Floor lamp", "مصباح أرضي"), ("Pendant lamp", "مصباح معلّق"), ("Table lamp", "مصباح طاولة")],
    "Textiles": [("Cushion cover 50×50 cm", "غطاء وسادة 50×50 سم"), ("Rug 170×240 cm", "سجادة 170×240 سم"), ("Curtains, 1 pair", "ستائر، زوج")],
    "Kitchen storage": [("Food container set", "طقم حافظات طعام"), ("Wall shelf", "رف حائط"), ("Drawer organiser", "منظّم أدراج")],
    "Desks": [("Desk 120×60 cm", "مكتب 120×60 سم"), ("Standing desk", "مكتب بوضعية الوقوف")],
}
COLOURS = [("white", "أبيض"), ("black-brown", "بني داكن"), ("oak effect", "بلوطي"), ("grey", "رمادي"), ("beige", "بيج")]


def ts(minutes: float) -> str:
    return (EPOCH + timedelta(minutes=minutes)).strftime("%Y-%m-%dT%H:%M:%SZ")


def iso(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def write(name, header, rows):
    with open(os.path.join(OUT, name), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\r\n")
        w.writerow(header)
        w.writerows(rows)


def main():
    os.makedirs(OUT, exist_ok=True)
    w = World(407, Params(n_skus=40), epoch_label="dc407")
    w.warmup(60, background_counts_mins=30, audit_mins=10)
    assert abs(w.t - 60 * 1440) < 1e-6

    skus, locs, erp_rows, wms_rows, events, counts, orders = [], {}, [], [], [], [], []
    hidden = {"note": "Latent physical truth for demo narration and tests only. Never imported.", "positions": []}

    # ---------- background ----------
    for s in w.skus:
        en, ar = ITEMS[s.category][s.idx % len(ITEMS[s.category])]
        cen, car = COLOURS[s.idx % len(COLOURS)]
        skus.append([s.code, f"{en}, {cen}", f"{ar}، {car}", s.category, CAT_AR[s.category], "EA", f"{s.cost / 100:.2f}", s.abc, CLIENT])
    for p in w.pos:
        L = p.loc
        if L.code not in locs:
            win = (60, 240) if L.safety_class == "UPPER_RACK" else ((180, 240) if L.safety_class == "LIVE_AISLE" else (None, None))
            locs[L.code] = [L.code, "A" if L.zone_kind == "PICK" else "B", L.code.split("-")[1], L.level, L.safety_class, L.travel_mins,
                            win[0] if win[0] is not None else "", win[1] if win[1] is not None else "", "REACH_TRUCK" if L.safety_class == "UPPER_RACK" else ""]
        code = w.skus[p.sku].code
        wms_rows.append([code, CLIENT, L.code, "AVAILABLE", p.rec, "EA", iso(CUTOFF)])
        hidden["positions"].append({"sku": code, "location": L.code, "true": p.true, "recorded": p.rec})
        erp_posted = {}
        for i, (t, typ, q, lag) in enumerate(p.events):
            ref_prefix = {"RECEIPT": "GR", "PICK": "GI", "DAMAGE": "DMG", "ADJUSTMENT": "ADJ", "RETURN": "RET", "MOVE_IN": "MV", "MOVE_OUT": "MV"}[typ]
            ref = f"{ref_prefix}-{p.idx:03d}-{i:04d}"
            etype = "MOVE" if typ.startswith("MOVE") else typ
            events.append(["WMS", f"W-{p.idx:03d}-{i:04d}", ref, etype, code, L.code, q, "EA", ts(t), ts(t + 2), ""])
            if lag is not None and t + lag <= 60 * 1440:
                events.append(["ERP", f"E-{p.idx:03d}-{i:04d}", ref, "ERP_POSTING", code, "", q, "EA", ts(t), ts(t + lag), ""])
                erp_posted[p.sku] = erp_posted.get(p.sku, 0) + q
                if (p.idx, i) in w.dup_events and t + lag + 5 <= 60 * 1440:
                    events.append(["ERP", f"E-{p.idx:03d}-{i:04d}-B", ref, "ERP_POSTING", code, "", q, "EA", ts(t), ts(t + lag + 5), ""])
        for (t, disc, observed, rec) in p.counts:
            counts.append([code, L.code, observed, "EA", ts(t), "CYCLE_COUNT"])
    for s in w.skus:
        erp_rows.append([s.code, CLIENT, "UNRESTRICTED", w.erp[s.idx], "EA", iso(CUTOFF)])

    # background open orders: lines due today (pick 14:00 local = 11:00Z)
    lines = sorted(w.open_lines, key=lambda l: l.id)
    order_no = 20001
    i = 0
    while i < len(lines):
        size = 1 + (order_no % 3)
        chunk = lines[i:i + size]
        i += size
        for ln, l in enumerate(chunk, 1):
            alloc = w.allocate(l.sku, l.qty)
            # dispatch deadline within the 48h commitment; pick wave at 14:00 local
            orders.append([f"SO-{order_no}", f"CUST-{(order_no * 37) % 9000 + 1000}", CLIENT, ln, w.skus[l.sku].code, l.qty, "EA", "ALLOCATED", 3,
                           ts(l.created), ts(l.deadline), ts(l.pick_at), w.pos[alloc[0][0]].loc.code, alloc[0][1]])
            for loc_idx, q in alloc[1:]:
                orders.append([f"SO-{order_no}", "", CLIENT, ln, w.skus[l.sku].code, l.qty, "EA", "ALLOCATED", 3, ts(l.created), ts(l.deadline), ts(l.pick_at), w.pos[loc_idx].loc.code, q])
        order_no += 1

    # ---------- scenarios (zone M) ----------
    Z = lambda h, m=0: iso(datetime(2026, 12, 11, 5, 0, tzinfo=timezone.utc) + timedelta(hours=h - 8, minutes=m))  # local hour on 11 Dec
    mloc = [
        ["M-01-01", "M", "01", 0, "FLOOR", 3, "", "", ""],
        ["M-02-05", "M", "02", 5, "UPPER_RACK", 5, 60, 240, "REACH_TRUCK"],
        ["M-03-01", "M", "03", 0, "LIVE_AISLE", 4, "", "", ""],  # no approved window today
        ["M-04-01", "M", "04", 0, "FLOOR", 3, "", "", ""],
        ["M-05-01", "M", "05", 0, "FLOOR", 3, "", "", ""],
        ["M-06-01", "M", "06", 1, "FLOOR", 3, "", "", ""],
        ["M-07-01", "M", "07", 0, "FLOOR", 3, "", "", ""],
        ["M-07-02", "M", "07", 1, "FLOOR", 3, "", "", ""],
        ["M-08-01", "M", "08", 0, "FLOOR", 1, "", "", ""],
        ["M-09-02", "M", "09", 1, "FLOOR", 3, "", "", ""],
        ["M-10-01", "M", "10", 0, "FLOOR", 2, "", "", ""],
        ["M-10-02", "M", "10", 0, "FLOOR", 2, "", "", ""],
        ["M-11-01", "M", "11", 0, "FLOOR", 2, "", "", ""],
        ["M-11-02", "M", "11", 0, "FLOOR", 2, "", "", ""],
        ["M-12-01", "M", "12", 0, "FLOOR", 2, "", "", ""],
        ["M-13-01", "M", "13", 1, "FLOOR", 2, "", "", ""],
    ]
    for l in mloc:
        locs[l[0]] = l
    S = [  # code, en, ar, category, cost SAR, abc
        ("SKU-70015", "Bookcase 80×202 cm, white", "مكتبة 80×202 سم، أبيض", "Bookcases", "349.00", "A"),
        ("SKU-70022", "Armchair, beige", "كرسي بذراعين، بيج", "Chairs", "599.00", "A"),
        ("SKU-70031", "Shelving unit 77×147 cm, oak effect", "وحدة أرفف 77×147 سم، بلوطي", "Bookcases", "229.00", "C"),
        ("SKU-70038", "Dining chair, black-brown", "كرسي طعام، بني داكن", "Chairs", "189.00", "A"),
        ("SKU-70044", "Side table, white", "طاولة جانبية، أبيض", "Tables", "99.00", "B"),
        ("SKU-70057", "Wardrobe, 2 doors, white", "خزانة ملابس، بابان، أبيض", "Wardrobes", "1299.00", "B"),
        ("SKU-70063", "Floor lamp, black", "مصباح أرضي، أسود", "Lighting", "149.00", "B"),
        ("SKU-70064", "Pendant lamp, white", "مصباح معلّق، أبيض", "Lighting", "89.00", "B"),
        ("SKU-70071", "3-seat sofa, grey", "كنبة ثلاثية، رمادي", "Sofas", "2499.00", "B"),
        ("SKU-70072", "Corner sofa, beige", "كنبة زاوية، بيج", "Sofas", "3999.00", "C"),
        ("SKU-70080", "Coffee table, oak effect", "طاولة قهوة، بلوطي", "Tables", "449.00", "B"),
        ("SKU-70085", "Desk 120×60 cm, white", "مكتب 120×60 سم، أبيض", "Desks", "549.00", "C"),
        ("SKU-70090", "Rug 170×240 cm, beige", "سجادة 170×240 سم، بيج", "Textiles", "699.00", "C"),
        ("SKU-70095", "Bed frame 160×200 cm, oak effect", "هيكل سرير 160×200 سم، بلوطي", "Beds", "1099.00", "B"),
    ]
    for code, en, ar, cat, cost, abc in S:
        skus.append([code, en, ar, cat, CAT_AR[cat], "EA", cost, abc, CLIENT])
    skus.append(["SKU-70099", "Drawer organiser, grey", "منظّم أدراج، رمادي", "Kitchen storage", CAT_AR["Kitchen storage"], "EA", "", "C", CLIENT])  # cost unknown on purpose

    def pos(code, loc, erp, wms, true=None):
        if erp is not None:
            erp_rows.append([code, CLIENT, "UNRESTRICTED", erp, "EA", iso(CUTOFF)])
        if wms is not None:
            wms_rows.append([code, CLIENT, loc, "AVAILABLE", wms, "EA", iso(CUTOFF)])
        hidden["positions"].append({"sku": code, "location": loc, "true": true if true is not None else wms, "recorded": wms})

    def matched_flow(code, loc, n, start_day=20):
        """Matched receipt/pick history so movement features are realistic (posted on both sides)."""
        for k in range(n):
            t = (start_day + k * 3) * 1440 + 600
            q = -2 if k % 3 else 6
            typ, pre = ("PICK", "GI") if q < 0 else ("RECEIPT", "GR")
            ref = f"{pre}-{code[-5:]}-{k:03d}"
            events.append(["WMS", f"W-{code[-5:]}-{k:03d}", ref, typ, code, loc, q, "EA", ts(t), ts(t + 2), ""])
            events.append(["ERP", f"E-{code[-5:]}-{k:03d}", ref, "ERP_POSTING", code, "", q, "EA", ts(t), ts(t + 75), ""])

    # A — three truths
    pos("SKU-70015", "M-05-01", 15, 12, true=10)
    matched_flow("SKU-70015", "M-05-01", 8)
    counts.append(["SKU-70015", "M-05-01", 10, "EA", "2026-12-10T19:30:00Z", "BLIND_COUNT"])
    # B — hidden discrepancy (records agree 20, truth 17, last count 41 days ago)
    pos("SKU-70022", "M-06-01", 20, 20, true=17)
    matched_flow("SKU-70022", "M-06-01", 14, start_day=18)
    counts.append(["SKU-70022", "M-06-01", 24, "EA", "2026-10-30T07:10:00Z", "CYCLE_COUNT"])
    # C — prioritisation
    pos("SKU-70031", "M-07-02", 340, 240, true=240)
    pos("SKU-70038", "M-07-01", 24, 21, true=19)
    matched_flow("SKU-70038", "M-07-01", 10)
    pos("SKU-70044", "M-08-01", 12, 12, true=11)
    # D — recovery (WMS says 15 at M-04-01; truth: 10 there, 5 misplaced at M-09-02 of which 2 damaged)
    pos("SKU-70057", "M-04-01", 15, 15, true=10)
    hidden["positions"].append({"sku": "SKU-70057", "location": "M-09-02", "true": 5, "recorded": None, "note": "3 sellable + 2 damaged, misplaced"})
    # E — posting delay (pending within grace) and overdue
    pos("SKU-70063", "M-10-01", 20, 18)
    events.append(["WMS", "W-70063-DMG", "DMG-70063-1210", "DAMAGE", "SKU-70063", "M-10-01", -2, "EA", "2026-12-10T18:30:00Z", "2026-12-10T18:32:00Z", ""])
    pos("SKU-70064", "M-10-02", 30, 26)
    events.append(["WMS", "W-70064-ADJ", "ADJ-70064-1208", "ADJUSTMENT", "SKU-70064", "M-10-02", -4, "EA", "2026-12-08T09:00:00Z", "2026-12-08T09:05:00Z", ""])
    # F — unsafe access
    pos("SKU-70071", "M-02-05", 6, 6, true=6)
    counts.append(["SKU-70071", "M-02-05", 6, "EA", "2026-11-02T09:00:00Z", "CYCLE_COUNT"])
    pos("SKU-70072", "M-03-01", 4, 5, true=4)
    # G — shared allocation, missing ERP row
    pos("SKU-70080", "M-11-01", 5, 5, true=5)
    counts.append(["SKU-70080", "M-11-01", 5, "EA", "2026-12-10T18:00:00Z", "BLIND_COUNT"])
    pos("SKU-70085", "M-11-02", None, 7, true=7)
    # H — damaged goods and returns (field reports are created by the seed through the app services)
    pos("SKU-70090", "M-12-01", 9, 9, true=9)
    # Duplicate ERP posting of one goods receipt
    pos("SKU-70095", "M-13-01", 22, 16, true=16)
    events.append(["WMS", "W-70095-GR", "GR-70095-1203", "RECEIPT", "SKU-70095", "M-13-01", 6, "EA", "2026-12-03T07:00:00Z", "2026-12-03T07:02:00Z", ""])
    events.append(["ERP", "E-70095-GR", "GR-70095-1203", "ERP_POSTING", "SKU-70095", "", 6, "EA", "2026-12-03T07:00:00Z", "2026-12-03T08:15:00Z", ""])
    events.append(["ERP", "E-70095-GR-2", "GR-70095-1203", "ERP_POSTING", "SKU-70095", "", 6, "EA", "2026-12-03T07:00:00Z", "2026-12-03T08:16:00Z", ""])
    pos("SKU-70099", "M-01-01", 3, 3, true=3)
    # Unmapped ERP alias -> rejected row at import
    erp_rows.append(["ERP-ALIAS-9999", CLIENT, "UNRESTRICTED", 11, "EA", iso(CUTOFF)])

    o = []
    def order(no, cust, sku, qty, deadline_h, pick_h, loc, day=11, line=1, status="ALLOCATED", prio=2):
        dl = Z(deadline_h) if day == 11 else iso(datetime(2026, 12, 12, deadline_h - 3, 0, tzinfo=timezone.utc))
        pk = Z(pick_h) if day == 11 else iso(datetime(2026, 12, 12, pick_h - 3, 0, tzinfo=timezone.utc))
        o.append([no, cust, CLIENT, line, sku, qty, "EA", status, prio, "2026-12-09T09:00:00Z", dl, pk, loc, qty])
    order("SO-10015", "CUST-5521", "SKU-70015", 5, 16, 13, "M-05-01")
    order("SO-10016", "CUST-5522", "SKU-70015", 5, 18, 14, "M-05-01")
    order("SO-10017", "CUST-5523", "SKU-70015", 5, 10, 8, "M-05-01", day=12)
    for k, q in enumerate([6, 6, 6]):
        order(f"SO-1002{k}", f"CUST-56{k}0", "SKU-70022", q, 17 + k, 13 + k, "M-06-01")
    for k, q in enumerate([2, 2, 3, 3]):
        order(f"SO-1003{k}", f"CUST-57{k}0", "SKU-70038", q, 16, 13, "M-07-01")
    for k, q in enumerate([1, 2, 2]):
        order(f"SO-1004{k}", f"CUST-58{k}0", "SKU-70044", q, 16, 13, "M-08-01")
    order("SO-10057", "CUST-5901", "SKU-70057", 15, 18, 14, "M-04-01")
    order("SO-10071", "CUST-5911", "SKU-70071", 2, 17, 14, "M-02-05")
    order("SO-10072", "CUST-5912", "SKU-70071", 2, 17, 14, "M-02-05")
    order("SO-10073", "CUST-5913", "SKU-70072", 3, 17, 14, "M-03-01")
    order("SO-10080", "CUST-5921", "SKU-70080", 4, 15, 12, "M-11-01")
    order("SO-10081", "CUST-5922", "SKU-70080", 4, 17, 14, "M-11-01")
    order("SO-10063", "CUST-5931", "SKU-70063", 3, 17, 14, "M-10-01")
    order("SO-10090", "CUST-5941", "SKU-70090", 1, 16, 13, "M-12-01", status="CANCELLED")
    orders = o + orders

    # ---------- write ----------
    write("skus.csv", ["sku_code", "name_en", "name_ar", "category_en", "category_ar", "base_uom", "unit_cost_sar", "abc_class", "client_code"], skus)
    write("locations.csv", ["location_code", "zone", "aisle", "level", "safety_class", "travel_mins", "access_from_min", "access_to_min", "required_qualification"], sorted(locs.values()))
    write("erp_snapshot_2026-12-10.csv", ["sku_code", "client_code", "erp_status", "quantity", "uom", "cutoff_at"], erp_rows)
    write("wms_snapshot_2026-12-10.csv", ["sku_code", "client_code", "location_code", "wms_status", "quantity", "uom", "cutoff_at"], wms_rows)
    write("events_2026-12-10.csv", ["source", "source_event_id", "business_ref", "event_type", "sku_code", "location_code", "quantity", "uom", "effective_at", "recorded_at", "reversal_of"], events)
    write("counts_history.csv", ["sku_code", "location_code", "observed_qty", "uom", "counted_at", "count_type"], counts)
    write("orders_2026-12-11.csv", ["order_no", "customer_ref", "client_code", "line_no", "sku_code", "quantity", "uom", "status", "priority", "authorized_at", "dispatch_deadline", "pick_start_at", "alloc_location", "alloc_qty"], orders)
    # Morning exports (07:30 Riyadh, before the shift): ERP posts the pending lamp damage (scenario E aligns); nothing else changes.
    erp_next = [r[:] for r in erp_rows]
    for r in erp_next:
        r[5] = "2026-12-11T04:30:00Z"
        if r[0] == "SKU-70063":
            r[3] = 18
    wms_next = [r[:5] + ["EA", "2026-12-11T04:30:00Z"] for r in wms_rows]
    write("erp_snapshot_2026-12-11.csv", ["sku_code", "client_code", "erp_status", "quantity", "uom", "cutoff_at"], erp_next)
    write("wms_snapshot_2026-12-11.csv", ["sku_code", "client_code", "location_code", "wms_status", "quantity", "uom", "cutoff_at"], wms_next)
    write("events_2026-12-11.csv", ["source", "source_event_id", "business_ref", "event_type", "sku_code", "location_code", "quantity", "uom", "effective_at", "recorded_at", "reversal_of"],
          [["ERP", "E-70063-DMG", "DMG-70063-1210", "ERP_POSTING", "SKU-70063", "", -2, "EA", "2026-12-10T18:30:00Z", "2026-12-10T22:10:00Z", ""]])
    months = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
    causes = [("POSTING_DELAY", "CONFIRMED"), ("DUPLICATE_POSTING", "CONFIRMED"), ("UNRECORDED_DAMAGE", "CONFIRMED"), ("PICKING_ERROR", "SUSPECTED"),
              ("RECEIVING_DISCREPANCY", "SUSPECTED"), ("RETURNS_NOT_BOOKED", "CONFIRMED")]  # FLOW brief's six categories; counts synthetic
    mm = []
    for mi, m in enumerate(months):
        for ci, (c, st) in enumerate(causes):
            base = [14, 3, 9, 7, 6, 11][ci]
            peak = 1.5 if m == "2026-09" else 1.0  # illustrative seasonal peak in synthetic aggregates
            n_adj = int(round(base * peak * (1 + ((mi * 7 + ci * 3) % 5 - 2) / 10)))
            over = int(round(n_adj * [0.35, 0.6, 0.5, 0.8, 0.7, 0.4][ci]))
            mm.append([m, c, st, over, n_adj, f"{n_adj * [410, 980, 760, 520, 640, 300][ci]:.2f}"])
    write("monthly_metrics.csv", ["month", "root_cause", "cause_status", "oversold_lines", "adjustment_count", "adjustment_gross_sar"], mm)

    manifest = {
        "fixture_schema": "talafi-fixtures-v1",
        "scenario_set": "case-brief-A-H",
        "synthetic": True,
        "cutoff": iso(CUTOFF),
        "demo_now": iso(DEMO_NOW),
        "timezone": "Asia/Riyadh",
        "background": {"world_seed": 407, "skus": 40, "days": 60},
        "scenarios": {
            "A": {"sku": "SKU-70015", "expect": {"erp": 15, "wms": 12, "physical": 10, "erp_wms_delta": 3, "wms_physical_delta": 2, "confirmed_short_units": 5, "ready_lines": 2}},
            "B": {"sku": "SKU-70022", "expect": {"erp": 20, "wms": 20, "line_state": "UNVERIFIED", "blind_count_reveals": 17}},
            "C": {"skus": ["SKU-70031", "SKU-70038", "SKU-70044"], "zone": "M", "budget_mins": 12, "expect": {"tasks": ["SKU-70038|M-07-01 (7 min)", "SKU-70044|M-08-01 (5 min)"], "covered_lines": 7, "largest_gap_first_task": "SKU-70031"}},
            "D": {"sku": "SKU-70057", "expect": {"pick_location_count": 10, "found_elsewhere": 5, "damaged": 2, "fulfillable": 13, "remaining_short": 2, "order_decision": "CLIENT_DECISION_REQUIRED"}},
            "E": {"skus": ["SKU-70063", "SKU-70064"], "expect": {"SKU-70063": "PENDING_POSTING then MATCHED after 11 Dec import", "SKU-70064": "OVERDUE_POSTING"}},
            "F": {"skus": ["SKU-70071", "SKU-70072"], "expect": {"SKU-70071": "UPPER_RACK scheduled only to REACH_TRUCK operator inside 09:00-12:00", "SKU-70072": "SAFETY_INELIGIBLE live aisle without approved window"}},
            "G": {"skus": ["SKU-70080", "SKU-70085"], "expect": {"SO-10081": "CONFIRMED_SHORT 3 (shared stock claimed by SO-10080)", "SKU-70085": "MISSING_IN_ERP", "reimport": "DUPLICATE batch, no new rows", "ERP-ALIAS-9999": "rejected row UNKNOWN_SKU"}},
            "H": {"sku": "SKU-70090", "expect": {"return": "PENDING_INSPECTION until supervisor disposition", "damage": "QUARANTINED; unresolved alert without same-day source acknowledgment"}},
            "DUP": {"sku": "SKU-70095", "expect": {"classification": "SUSPECTED_DUPLICATE"}},
        },
    }
    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    with open(os.path.join(OUT, "hidden_truth.json"), "w") as f:
        json.dump(hidden, f, indent=1)
    print("fixtures:", {"skus": len(skus), "locations": len(locs), "erp": len(erp_rows), "wms": len(wms_rows), "events": len(events), "counts": len(counts), "order_rows": len(orders)})


if __name__ == "__main__":
    main()
