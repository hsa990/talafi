"""Crops and composites real TALAFI screenshots for the v3 deck (EN and AR).

Every image comes from the synthetic demo tenant (presentation/build/capture-story.mjs and the
existing assets/screens set). Nothing is redrawn: crops are cut from the PNGs, placed on a quiet
ground, and the one row that matters gets a jade outline.
Run from the repo root: <python with Pillow> presentation/build-v3/crops.py
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ST, SC, OUT = ROOT / "assets/story", ROOT / "assets/screens", ROOT / "assets/v3"
OUT.mkdir(parents=True, exist_ok=True)
BOX = json.loads((ST / "boxes.json").read_text())["boxes"]
GROUND = (238, 241, 236)
LINE = (198, 206, 200)
JADE = (86, 159, 140)
PPI = 300


def css_box(name, key="row"):
    b = BOX[name][key]
    return (b["x"] * 2, b["y"] * 2, (b["x"] + b["w"]) * 2, (b["y"] + b["h"]) * 2)


def canvas(w_in, h_in):
    return Image.new("RGB", (round(w_in * PPI), round(h_in * PPI)), GROUND)


def place(dst, src, rect, x, y, w=None, h=None, hl=None, pad=10):
    """Paste src.crop(rect) scaled to width w (or height h) at x,y; outline hl (src coords)."""
    im = src.crop(rect)
    s = (w / im.width) if w else (h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    d = ImageDraw.Draw(dst)
    d.rectangle([x - 2, y - 2, x + im.width + 1, y + im.height + 1], outline=LINE, width=2)
    dst.paste(im, (x, y))
    if hl:
        hx0, hy0, hx1, hy1 = [(v - o) * s for v, o in zip(hl, (rect[0], rect[1], rect[0], rect[1]))]
        d.rounded_rectangle([x + hx0 - pad, y + hy0 - pad, x + hx1 + pad, y + hy1 + pad], radius=14, outline=JADE, width=7)
    return im.width, im.height


def load(p):
    return Image.open(p).convert("RGB")


def mirror_x(rect, width=2880):
    x0, y0, x1, y1 = rect
    return (width - x1, y0, width - x0, y1)


def build(lang):
    ar = lang == "ar"
    sfx = f"-{lang}.png"
    out = {}
    W, H = 8.3, 4.65  # the stage frame on slide 4, inches
    Wpx, Hpx = round(W * PPI), round(H * PPI)

    # 1. Hidden risk: risk ranking around rank 12 (records agree, shelf stale)
    src = load(ST / f"b-risk{sfx}")
    rect = (810, 100, 2410, 1045) if ar else (470, 100, 2070, 1045)
    c = canvas(W, H)
    hl = css_box(f"b-risk{sfx}")
    hl = (max(hl[0], rect[0] + 8), hl[1], min(hl[2], rect[2] - 8), hl[3])
    iw = Wpx - 120
    place(c, src, rect, 60, 60, w=iw, hl=hl)
    c.save(OUT / f"s4-1-risk{sfx}"); out["s4-1"] = 1

    # 3. Plan: CP-SAT verification plan card
    src = load(ST / f"g-plan{sfx}")
    rect = mirror_x((1272, 318, 2832, 1238)) if ar else (1272, 318, 2832, 1238)
    c = canvas(W, H)
    place(c, src, rect, 60, 60, w=Wpx - 120)
    c.save(OUT / f"s4-3-plan{sfx}")

    # 4. Physical verification: the floor app (blind) + the recorded blind count
    phone = load(SC / f"07-blind-count-{lang}-390.png")
    case = load(ST / f"k-case-approved{sfx}")
    c = canvas(W, H)
    ph_rect = (0, 0, 780, 1430)
    ph_h = Hpx - 120
    pw = round(780 * ph_h / 1430)
    place(c, phone, ph_rect, (Wpx - 60 - pw) if ar else 60, 60, h=ph_h)
    bc_rect = (40, 470, 930, 770) if ar else (1950, 470, 2840, 770)
    bw = Wpx - pw - 60 * 3
    bh = round(300 * bw / 890)
    place(c, case, bc_rect, 60 if ar else pw + 120, (Hpx - bh) // 2, w=bw,
          hl=(bc_rect[0] + 16, 592, bc_rect[2] - 16, 668))
    c.save(OUT / f"s4-4-count{sfx}")

    # 5. Authorised resolution: correction instruction + case history
    c = canvas(W, H)
    corr = (950, 2815, 2390, 3080) if ar else (500, 2930, 1930, 3150)
    hist = (80, 760, 930, 1560) if ar else (1950, 760, 2800, 1560)
    cw, ch = place(c, case, corr, 60, 60, w=Wpx - 120)
    hh = Hpx - ch - 240
    hw = round(850 * hh / 800)
    place(c, case, hist, (Wpx - 60 - hw) if ar else 60, 60 + ch + 60, h=hh)
    c.save(OUT / f"s4-5-approved{sfx}")

    # 6. Outcome: order exposure after the correction (SO-10022 short by 1)
    src = load(ST / f"l-orders-after{sfx}")
    rect = mirror_x((480, 440, 2832, 1800)) if ar else (480, 440, 2832, 1800)
    hl = css_box(f"l-orders-after{sfx}")
    hl = (max(hl[0], rect[0] + 8), hl[1], min(hl[2], rect[2] - 8), hl[3])
    c = canvas(W, H)
    place(c, src, rect, 60, 60, w=Wpx - 120, hl=hl)
    c.save(OUT / f"s4-6-after{sfx}")

    # Product evidence for slide 6 and backup: reconciliation and exceptions
    for name, file in (("recon", "a-reconciliation"), ("exceptions", "e-exceptions"), ("reports", "f-insights")):
        src = load(ST / f"{file}{sfx}")
        rect = mirror_x((480, 140, 2832, 1530)) if ar else (480, 140, 2832, 1530)
        src.crop(rect).save(OUT / f"ev-{name}{sfx}")
    return out


for lang in ("en", "ar"):
    build(lang)
    print("built", lang)
