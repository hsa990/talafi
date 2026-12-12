// Original vector art for the v3 deck, drawn as SVG and rendered to PNG with headless Chromium.
//   warehouse(-rtl).png  the inventory journey: receiving, put-away, storage, picking, dispatch
//                        (a conceptual warehouse, not FLOW's DC 407), plus pins.json with fault anchors
// Coordinates are slide inches. Run from the repo root: node presentation/build-v3/art.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '..', '..', 'apps', 'web');
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test');
const OUT = path.resolve(here, '..', 'assets', 'v3');
fs.mkdirSync(OUT, { recursive: true });
const PPI = 288;

// ---------- oblique projection: x runs along the flow, y recedes up-right, z is height ----------
const W = 11.83, H = 2.95, KX = 0.5, KY = 0.29, BASE = 2.78;
const P = (x, y, z) => [x + KX * y, BASE - z - KY * y];
const pt = (p) => `${(p[0] * 100).toFixed(1)},${(p[1] * 100).toFixed(1)}`;
const poly = (pts, fill) => `<polygon points="${pts.map(pt).join(' ')}" fill="${fill}"/>`;

const shapes = [];
// cuboid: [x0,x1] [y0,y1] [z0,z1], tones: front, top, side
function box(x0, x1, y0, y1, z0, z1, [front, top, side], key = 0) {
  shapes.push({ sort: [-y1, x0, z0, key], svg:
    poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], side)
    + poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top)
    + poly([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], front) });
}
function wheel(x, y, r = 0.09) {
  const [cx, cy] = P(x, y, r);
  shapes.push({ sort: [-y + 0.001, x, 0, 9], svg: `<ellipse cx="${cx * 100}" cy="${cy * 100}" rx="${r * 100}" ry="${r * 100}" fill="#192321"/><ellipse cx="${cx * 100}" cy="${cy * 100}" rx="${r * 42}" ry="${r * 42}" fill="#8A9792"/>` });
}

const T = {
  floor: ['#CBD2CC', '#E6EAE4', '#BCC4BE'],
  upright: ['#102D2B', '#2C4A46', '#1A3A37'],
  beam: ['#569F8C', '#86BDAE', '#3F7F6E'],
  pallet: ['#B89A63', '#D2B985', '#9F834F'],
  boxA: ['#E2D3B0', '#F0E6CE', '#CDBB92'],
  boxB: ['#D3C095', '#E5D7B4', '#BBA678'],
  truck: ['#DCE2DD', '#F1F3F0', '#C2CCC6'],
  cab: ['#102D2B', '#2C4A46', '#1A3A37'],
  lift: ['#569F8C', '#86BDAE', '#3F7F6E'],
  cart: ['#8EA39C', '#B4C4BE', '#768C85'],
  door: ['#AEB9B3', '#C9D1CC', '#98A49E'],
};
const palletWithBoxes = (x, y, z, w = 0.6, d = 0.5, h = 0.42, tone = T.boxA) => {
  box(x, x + w, y, y + d, z, z + 0.07, T.pallet);
  box(x + 0.03, x + w - 0.03, y + 0.03, y + d - 0.03, z + 0.07, z + 0.07 + h, tone, 1);
};

// floor slab and zone seams
box(0, 11.0, 0, 1.6, -0.07, 0, T.floor, -9);
const seams = [2.1, 4.3, 7.1, 9.1];

// 1. Receiving: dock door, inbound trailer, two pallets
box(0.05, 1.75, 1.42, 1.5, 0, 1.45, T.door, -1);
box(0.15, 1.65, 1.0, 1.42, 0.16, 1.25, T.truck);
wheel(0.45, 1.05); wheel(1.35, 1.05);
palletWithBoxes(0.25, 0.25, 0, 0.62, 0.5, 0.46);
palletWithBoxes(1.05, 0.35, 0, 0.62, 0.5, 0.34, T.boxB);

// 2. Put-away: forklift lifting a pallet
box(2.45, 3.05, 0.4, 0.9, 0.12, 0.58, T.lift);
box(2.55, 2.95, 0.45, 0.85, 0.58, 0.98, T.cab);
box(3.05, 3.12, 0.42, 0.88, 0, 1.25, T.upright);
wheel(2.6, 0.4, 0.1); wheel(2.95, 0.4, 0.1);
palletWithBoxes(3.15, 0.4, 0.5, 0.62, 0.5, 0.4);

// 3. Storage: two rack bays, three levels
const uprights = [4.45, 5.7, 6.95];
// Rack frames: a front and a back post per upright, beams front and back.
for (const ux of uprights) for (const [y0, y1] of [[1.24, 1.3], [0.3, 0.36]]) box(ux, ux + 0.07, y0, y1, 0, 2.05, T.upright, 2);
for (const z of [0.62, 1.24, 1.86]) for (let b = 0; b < 2; b++) for (const [y0, y1] of [[1.24, 1.3], [0.3, 0.36]]) box(uprights[b] + 0.07, uprights[b + 1], y0, y1, z - 0.07, z, T.beam, 3);
const fill = [[0, 0, T.boxA], [0, 1, T.boxB], [1, 0, T.boxB], [1, 1, T.boxA], [2, 1, T.boxA], [2, 0, null]];
for (const [lvl, bay, tone] of fill) {
  if (!tone) continue;
  const z = [0.0, 0.62, 1.24][lvl];
  palletWithBoxes(uprights[bay] + 0.14, 0.42, z, 1.0, 0.75, lvl === 2 ? 0.36 : 0.42, tone);
}
palletWithBoxes(uprights[1] + 0.14, 0.42, 1.86, 1.0, 0.75, 0.3, T.boxB);

// 4. Picking: low pick-face shelving, cart with totes
box(7.3, 8.95, 0.95, 1.35, 0, 0.06, T.upright);
for (const ux of [7.3, 8.1, 8.89]) for (const [y0, y1] of [[1.29, 1.35], [0.95, 1.01]]) box(ux, ux + 0.06, y0, y1, 0, 1.0, T.upright, 2);
for (const z of [0.5, 1.0]) for (const [y0, y1] of [[1.29, 1.35], [0.95, 1.01]]) box(7.36, 8.89, y0, y1, z - 0.06, z, T.beam, 3);
for (const [x, z, tone] of [[7.42, 0.06, T.boxA], [7.75, 0.06, T.boxB], [8.2, 0.06, T.boxA], [8.5, 0.06, T.boxB], [7.45, 0.5, T.boxB], [8.22, 0.5, T.boxA], [8.55, 0.5, T.boxA]]) box(x, x + 0.28, 1.04, 1.3, z, z + 0.3, tone, 4);
box(7.55, 8.25, 0.25, 0.65, 0.16, 0.22, T.cart);
box(8.2, 8.26, 0.25, 0.65, 0.22, 0.7, T.cart, 2);
box(7.62, 7.92, 0.3, 0.6, 0.22, 0.44, T.boxA, 5);
box(7.94, 8.18, 0.3, 0.6, 0.22, 0.4, T.boxB, 5);
wheel(7.65, 0.28, 0.06); wheel(8.15, 0.28, 0.06);

// 5. Dispatch: outbound truck
box(9.3, 10.55, 0.55, 1.25, 0.16, 1.18, T.truck);
box(10.55, 10.98, 0.6, 1.2, 0.16, 0.86, T.cab);
wheel(9.6, 0.55); wheel(10.25, 0.55); wheel(10.8, 0.6);
palletWithBoxes(9.35, 0.12, 0, 0.55, 0.35, 0.3, T.boxB);

shapes.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.sort[i] !== b.sort[i]) return a.sort[i] - b.sort[i]; return 0; });
const seamSvg = seams.map((x) => `<polyline points="${pt(P(x, 0, 0))} ${pt(P(x, 1.6, 0))}" stroke="#C3CBC5" stroke-width="1.6" stroke-dasharray="6 6" fill="none"/>`).join('');
const svgBody = shapes[0].svg + seamSvg + shapes.slice(1).map((s) => s.svg).join('');

// Fault anchors (slide inches inside the image) and zone centres for labels
const pins = {
  size: { w: W, h: H },
  faults: [P(0.56, 0.5, 0.53), P(3.46, 0.65, 0.97), P(5.3, 0.8, 0.5), P(7.9, 0.45, 0.5)].map(([x, y]) => ({ x: +x.toFixed(3), y: +y.toFixed(3) })),
  zones: [[0, 2.1], [2.1, 4.3], [4.3, 7.1], [7.1, 9.1], [9.1, 11.0]].map(([a, b]) => +(((a + b) / 2) + 0.2).toFixed(3)),
};

async function render(name, svg, w, h, flip) {
  const html = `<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${w * PPI}" height="${h * PPI}" viewBox="0 0 ${w * 100} ${h * 100}" style="display:block${flip ? ';transform:scaleX(-1)' : ''}">${svg}</svg></body></html>`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Math.round(w * PPI), height: Math.round(h * PPI) } });
  await p.setContent(html);
  await p.screenshot({ path: path.join(OUT, name), omitBackground: true });
  await b.close();
  console.log('wrote', name);
}

await render('warehouse.png', svgBody, W, H, false);
await render('warehouse-rtl.png', svgBody, W, H, true);
fs.writeFileSync(path.join(OUT, 'warehouse-pins.json'), JSON.stringify(pins, null, 1));
