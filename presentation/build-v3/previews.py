"""Render slide previews and contact sheets from the PDFs (pypdfium2 + Pillow)."""
import sys
from pathlib import Path
import pypdfium2 as pdfium
from PIL import Image, ImageDraw

root = Path(sys.argv[1])
out = root / "previews"
out.mkdir(exist_ok=True)
for lang in ("EN", "AR"):
    pdf = pdfium.PdfDocument(str(root / f"TALAFI_Pitch_{lang}.pdf"))
    thumbs = []
    for i, page in enumerate(pdf):
        im = page.render(scale=1920 / page.get_width()).to_pil().convert("RGB")
        im.save(out / f"{lang.lower()}-{i + 1:02d}.png")
        thumbs.append(im.resize((480, 270), Image.LANCZOS))
    cols = 4
    rows = (len(thumbs) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 490 + 10, rows * 300 + 10), (40, 44, 42))
    d = ImageDraw.Draw(sheet)
    for i, t in enumerate(thumbs):
        x, y = 10 + (i % cols) * 490, 10 + (i // cols) * 300
        sheet.paste(t, (x, y))
        d.text((x, y + 274), f"{i + 1}", fill=(230, 230, 230))
    sheet.save(root / f"contact-sheet-{lang.lower()}.png")
    print("rendered", lang, len(thumbs))
