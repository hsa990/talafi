"""Brand mark (apps/web/components/brand/mark.tsx path, redrawn) and the demo QR code as PNGs for the decks."""
from pathlib import Path
from PIL import Image, ImageDraw
import qrcode

OUT = Path(__file__).resolve().parents[1] / "assets" / "brand"
OUT.mkdir(parents=True, exist_ok=True)
STROKES = [[(3, 6), (15, 6)], [(3, 11), (11.5, 11)], [(3, 16), (8.5, 16), (12, 19.5), (21.5, 7)]]


def mark(hex_colour: str, size: int = 512) -> Image.Image:
    ss = size * 4
    k = ss / 24
    im = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rgb = tuple(int(hex_colour[i:i + 2], 16) for i in (0, 2, 4))
    w = round(2.25 * k)
    for path in STROKES:
        pts = [(x * k, y * k) for x, y in path]
        d.line(pts, fill=rgb, width=w, joint="curve")
        for x, y in pts:
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=rgb)
    return im.resize((size, size), Image.LANCZOS)


for name, colour in {"ivory": "F8F9F6", "deep": "102D2B", "jade": "569F8C"}.items():
    mark(colour).save(OUT / f"mark-{name}.png")

qr = qrcode.QRCode(border=2, box_size=24, error_correction=qrcode.constants.ERROR_CORRECT_M)
qr.add_data("https://talafi-demo.netlify.app/demo")
qr.make(fit=True)
qr.make_image(fill_color="#102D2B", back_color="white").convert("RGB").save(OUT / "qr-demo.png")
print(sorted(p.name for p in OUT.iterdir()))
