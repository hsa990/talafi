"""Crop the 2x product screenshots (synthetic demo tenant) into slide-ready images with rounded corners.
Run: python presentation/build/prep_assets.py   (needs Pillow). Input: presentation/assets/screens. Output: presentation/assets/crops."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC, OUT = ROOT / "assets" / "screens", ROOT / "assets" / "crops"
OUT.mkdir(parents=True, exist_ok=True)
BORDER = (198, 206, 200, 255)  # --border-strong

# name: (source file, (x0, y0, x1, y1) in CSS px at 1x, or None for the whole image)
CROPS = {
    "en": {
        "ct_full": ("01-control-tower-en-1440", None),
        "ct_summary": ("01-control-tower-en-1440", (255, 160, 1416, 290)),
        "ct_lines": ("01-control-tower-en-1440", (255, 305, 1060, 900)),
        "recon": ("02-reconciliation-en-1440", (255, 300, 1416, 640)),
        "plan_card": ("05-plan-proposed-en-1440", (636, 160, 1416, 572)),
        "plan_gantt": ("05-plan-proposed-en-1440", (636, 598, 1416, 820)),
        "agent_protected": ("13-shift-agent-en-1440", (257, 1032, 1015, 1745)),
        "agent_steps": ("13-shift-agent-en-1440", (257, 250, 1015, 1010)),
        "phone_count": ("07-blind-count-en-390", None),
        "phone_tasks": ("06-field-tasks-en-390", None),
        "case": ("09-case-detail-en-1440", (240, 56, 1440, 900)),
        "orders": ("03-order-exposure-en-1440", (240, 56, 1440, 900)),
        "lab": ("11-policy-lab-en-1440", (240, 56, 1440, 900)),
        "risk": ("04-risk-ranking-en-1440", (240, 56, 1440, 900)),
        "replan": ("14-plan-replan-en-1440", (240, 56, 1440, 900)),
        "exceptions": ("08-exceptions-en-1440", (240, 56, 1440, 900)),
        "reports": ("10-reports-en-1440", (240, 56, 1440, 900)),
    },
    "ar": {
        "ct_full": ("01-control-tower-ar-1440", None),
        "ct_summary": ("01-control-tower-ar-1440", (24, 160, 1185, 290)),
        "ct_lines": ("01-control-tower-ar-1440", (380, 305, 1185, 900)),
        "recon": ("02-reconciliation-ar-1440", (24, 300, 1185, 640)),
        "plan_card": ("05-plan-proposed-ar-1440", (24, 160, 808, 524)),
        "plan_gantt": ("05-plan-proposed-ar-1440", (24, 560, 808, 784)),
        "agent_protected": ("13-shift-agent-ar-1440", (424, 1010, 1184, 1700)),
        "agent_steps": ("13-shift-agent-ar-1440", (424, 250, 1184, 994)),
        "phone_count": ("07-blind-count-ar-390", None),
        "phone_tasks": ("06-field-tasks-ar-390", None),
        "case": ("09-case-detail-ar-1440", (0, 56, 1200, 900)),
        "orders": ("03-order-exposure-ar-1440", (0, 56, 1200, 900)),
        "lab": ("11-policy-lab-ar-1440", (0, 56, 1200, 900)),
    },
}


def rounded(im: Image.Image, radius: int, border: bool = True) -> Image.Image:
    im = im.convert("RGBA")
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius, fill=255)
    im.putalpha(mask)
    if border:
        ImageDraw.Draw(im).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius, outline=BORDER, width=2)
    return im


for lang, crops in CROPS.items():
    for name, (src, box) in crops.items():
        im = Image.open(SRC / f"{src}.png")
        scale = im.width / (390 if "-390" in src else 1440)
        if box:
            im = im.crop(tuple(round(v * scale) for v in box))
        radius = 44 if "phone" in name else 20
        rounded(im, radius).save(OUT / f"{name}-{lang}.png", optimize=True)
        print(f"{name}-{lang}.png", im.size)
