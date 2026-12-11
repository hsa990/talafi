"""Draws the deck backgrounds as flat-colour PNGs (no gradients, per DESIGN.md).

- cover:   deepest green, a faint rack-position dot grid, the TALAFI symbol drawn very large and
           faint behind the content, and drawn crisp along the bottom band: three records (ERP blue, WMS jade, shelf ochre) converging
           into one decision node. Used by the hook and closing slides.
- dark:    deep green with the dot grid and the faint large symbol (live product slide).
- light:   ivory with a very faint dot grid (content slides).
- backup:  white with an even fainter dot grid.

Every file has an "-rtl" twin, mirrored, for the Arabic deck.
Usage: python make_backgrounds.py   (needs Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "bg"
W, H = 3840, 2160          # 13.333 x 7.5 in at 288 px/in
PPI = W / 13.333
SS = 2                     # supersampling for clean edges


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def dot_grid(draw, color, alpha, step_in=0.25, r_px=2.4, margin_in=0.0):
    step = step_in * PPI * SS
    r = r_px * SS
    m = margin_in * PPI * SS
    y = step / 2 + m
    while y < H * SS - m:
        x = step / 2 + m
        while x < W * SS - m:
            draw.ellipse((x - r, y - r, x + r, y + r), fill=(*color, alpha))
            x += step
        y += step


def bezier(p0, p1, p2, p3, n=200):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = (1 - t) ** 3
        b = 3 * (1 - t) ** 2 * t
        c = 3 * (1 - t) * t ** 2
        d = t ** 3
        pts.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return pts


def symbol(draw, x0_in, x1_in, yc_in, spread_in, width_in, alpha):
    """Three records converge into a diamond node at (x1, yc). No line leaves the node."""
    s = PPI * SS
    x0, x1, yc, sp = x0_in * s, x1_in * s, yc_in * s, spread_in * s
    lw = max(2, int(width_in * s))
    bend = x0 + (x1 - x0) * 0.55
    rows = [(yc - sp, "8DB4D9"), (yc, "6FBBA5"), (yc + sp, "D9AE5F")]
    for y, col in rows:
        if y == yc:
            pts = [(x0, y), (x1, yc)]
        else:
            pts = [(x0, y), (bend, y)] + bezier((bend, y), (bend + (x1 - bend) * 0.5, y), (bend + (x1 - bend) * 0.5, yc), (x1, yc))[1:]
        draw.line(pts, fill=(*hex_rgb(col), alpha), width=lw, joint="curve")
        r = lw / 2
        draw.ellipse((x0 - r, y - r, x0 + r, y + r), fill=(*hex_rgb(col), alpha))
    d = max(0.17 * s, lw * 1.9)
    draw.polygon([(x1 - d, yc), (x1, yc - d), (x1 + d, yc), (x1, yc + d)], fill=(*hex_rgb("F8F9F6"), min(255, alpha + 40 if alpha > 60 else alpha)))


def render(name, ground, grid=None, motif=False, ghost=0):
    img = Image.new("RGBA", (W * SS, H * SS), (*hex_rgb(ground), 255))
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    if grid:
        dot_grid(draw, hex_rgb(grid[0]), grid[1])
    if ghost:
        # The same symbol drawn very large and very faint, behind the content: depth without a gradient.
        symbol(draw, x0_in=-0.6, x1_in=11.2, yc_in=3.75, spread_in=1.55, width_in=0.11, alpha=ghost)
    if motif:
        # Bottom band, right half: clear of the headline, panels, QR code and footer text.
        symbol(draw, x0_in=6.9, x1_in=12.55, yc_in=6.78, spread_in=0.24, width_in=0.035, alpha=92)
    img = Image.alpha_composite(img, layer).convert("RGB").resize((W, H), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f"{name}.png", optimize=True)
    img.transpose(Image.FLIP_LEFT_RIGHT).save(OUT / f"{name}-rtl.png", optimize=True)
    print("wrote", name)


if __name__ == "__main__":
    render("cover", "0B201D", grid=("F8F9F6", 20), motif=True, ghost=26)
    render("dark", "102D2B", grid=("F8F9F6", 18), ghost=20)
    render("light", "F8F9F6", grid=("192321", 16))
    render("backup", "FFFFFF", grid=("192321", 11))
