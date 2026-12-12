// Slide backgrounds and logo files for the v3 deck, drawn as SVG in the site's theme and rendered with headless Chromium.
// The site's own brand pieces carry the backgrounds: the TALAFI mark (three record strokes converging on a decision
// node, apps/web/components/brand/mark.tsx) drawn as a large flat-toned supergraphic, the ledger bars and dashed
// check lines of the sign-in panel (components/auth/brand-panel.tsx), and a rack-position dot grid.
// Flat colours only: every tone is an opaque mix of a record colour into the ground (no gradients, no glow).
// Each background has an "-rtl" twin, mirrored, for the Arabic deck. Run: node presentation/build-v3/backgrounds.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '..', '..', 'apps', 'web');
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test');
const OUT = path.resolve(here, '..', 'assets', 'v3');
fs.mkdirSync(OUT, { recursive: true });

const C = {
  night: '#0B201D', forest: '#102D2B', ivory: '#F8F9F6', sand: '#F1E9D7', ink: '#192321',
  erp: '#8DB4D9', wms: '#6FBBA5', shelf: '#D9AE5F', jade: '#569F8C',
  erpL: '#3D6A92', wmsL: '#2A6656', shelfL: '#9A6F22', deep: '#102D2B',
};
// Opaque mix of colour a into ground g by t (0..1).
const mix = (g, a, t) => {
  const h = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(h(g, i) + (h(a, i) - h(g, i)) * t).toString(16).padStart(2, '0')).join('');
};

// Canvas units: 1/100 inch, 13.333 x 7.5 in.
const VW = 1333.3, VH = 750;
const dots = (color, op, step = 25, r = 1.25) => {
  let s = '';
  for (let y = step / 2; y < VH; y += step) for (let x = step / 2; x < VW; x += step) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
  return `<g fill="${color}" fill-opacity="${op}">${s}</g>`;
};
// The site mark (24-unit box) at scale k, translated so its node centre sits at (cx, cy).
function mark(k, cx, cy, tones, sw = 2.1) {
  const tx = cx - 19 * k, ty = cy - 12 * k;
  const [e, w, s, n] = tones;
  return `<g transform="translate(${tx} ${ty}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${sw}">
    <path d="M2.5 12H15" stroke="${w}"/>
    <path d="M2.5 5.5H8.5L15 12" stroke="${e}"/>
    <path d="M2.5 18.5H8.5L15 12" stroke="${s}"/>
    <path d="M19 8.6L22.4 12L19 15.4L15.6 12Z" fill="${n}" stroke="none"/>
  </g>`;
}
const tonal = (g, t, node = C.jade, tn = t * 1.7) => [mix(g, C.erp, t), mix(g, C.wms, t), mix(g, C.shelf, t), mix(g, node, tn)];

const BG = {
  // S1 hook: the mark as architecture, entering from the reading-start edge, node near the far edge.
  mark: () => `<rect width="${VW}" height="${VH}" fill="${C.night}"/>
    ${mark(58, 1180, 400, tonal(C.night, 0.105))}
    ${dots(C.ivory, 0.075)}`,
  // S4 product: the same supergraphic, quieter, because screenshots sit on top.
  quiet: () => `<rect width="${VW}" height="${VH}" fill="${C.night}"/>
    ${mark(52, 1230, 470, tonal(C.night, 0.07))}
    ${dots(C.ivory, 0.06)}`,
  // S7 close: one large decision node behind the slide's own convergence point (6.1 in, 4.75 in).
  node: () => {
    const cx = 610, cy = 475, d = 360;
    return `<rect width="${VW}" height="${VH}" fill="${C.night}"/>
    <path d="M${cx} ${cy - d}L${cx + d} ${cy}L${cx} ${cy + d}L${cx - d} ${cy}Z" fill="${mix(C.night, C.jade, 0.12)}"/>
    <path d="M${cx} ${cy - d * 0.62}L${cx + d * 0.62} ${cy}L${cx} ${cy + d * 0.62}L${cx - d * 0.62} ${cy}Z" fill="${mix(C.night, C.jade, 0.19)}"/>
    ${dots(C.ivory, 0.07)}`;
  },
  // S3 reveal: the sign-in panel's ledger bars, very large, laid along the bottom edge as a ground, with its dashed check lines.
  ledger: () => {
    const bars = [[C.erp, 688, 1040], [C.wms, 710, 900], [C.shelf, 732, 780]];
    const h = 13;
    return `<rect width="${VW}" height="${VH}" fill="${C.forest}"/>
    ${mark(38, 1235, 300, tonal(C.forest, 0.085))}
    ${bars.map(([c, y, x2]) => `<line x1="-40" y1="${y}" x2="${x2}" y2="${y}" stroke="${mix(C.forest, c, 0.3)}" stroke-width="${h}" stroke-linecap="round"/>`).join('')}
    <g stroke="${C.ivory}" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="6 10">
      <line x1="780" y1="672" x2="780" y2="750"/><line x1="900" y1="672" x2="900" y2="750"/>
    </g>
    ${dots(C.ivory, 0.065)}`;
  },
  // S8 end: the mark again, as the deck's sign-off.
  end: () => `<rect width="${VW}" height="${VH}" fill="${C.forest}"/>
    ${mark(46, 1120, 560, tonal(C.forest, 0.1))}
    ${dots(C.ivory, 0.065)}`,
  // Light grounds: the site's canvas with the rack-position dot grid and a quiet mark in the far corner.
  ivory: () => `<rect width="${VW}" height="${VH}" fill="${C.ivory}"/>
    ${dots(C.ink, 0.075)}`,
  sand: () => `<rect width="${VW}" height="${VH}" fill="${C.sand}"/>
    ${dots('#8A7A55', 0.11)}`,
};

// Logo files: the site mark in the record palette, for dark and light grounds, and mirrored for Arabic.
const LOGOS = {
  'mark-dark': [C.erp, C.wms, C.shelf, C.ivory],
  'mark-light': [C.erpL, C.wmsL, C.shelfL, C.deep],
};

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
for (const [name, f] of Object.entries(BG)) {
  for (const rtl of [false, true]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="none"${rtl ? ' style="transform:scaleX(-1)"' : ''}>${f()}</svg>`;
    await p.setContent(`<html><body style="margin:0;background:#000">${svg}</body></html>`);
    const file = path.join(OUT, `bg-${name}${rtl ? '-rtl' : ''}.png`);
    await p.screenshot({ path: file, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
    console.log('wrote', path.relative(process.cwd(), file));
  }
}
await p.setViewportSize({ width: 512, height: 512 });
for (const [name, tones] of Object.entries(LOGOS)) {
  for (const rtl of [false, true]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 24 24"${rtl ? ' style="transform:scaleX(-1)"' : ''}>${mark(1, 19, 12, tones)}</svg>`;
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    const file = path.join(OUT, `${name}${rtl ? '-rtl' : ''}.png`);
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: 512, height: 512 } });
    console.log('wrote', path.relative(process.cwd(), file));
  }
}
await b.close();
