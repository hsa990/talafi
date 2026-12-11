// Renders docs/solution-ar/solution.html to docs/solution-ar/talafi-solution-ar.pdf with local fonts only.
// Usage (from apps/web): node scripts/solution-pdf.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, '..', '..', '..', 'docs', 'solution-ar');
const files = path.resolve(here, '..', 'node_modules', '@fontsource', 'ibm-plex-sans-arabic', 'files');
const RANGES = {
  arabic: 'U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC',
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+FEFF, U+FFFD',
};
const faces = [];
for (const [subset, range] of Object.entries(RANGES))
  for (const w of [400, 500, 600, 700]) {
    const b64 = fs.readFileSync(path.join(files, `ibm-plex-sans-arabic-${subset}-${w}-normal.woff2`)).toString('base64');
    faces.push(`@font-face{font-family:'IBM Plex Sans Arabic';font-weight:${w};font-style:normal;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range};}`);
  }
const html = fs.readFileSync(path.join(dir, 'solution.html'), 'utf8').replace('/*FONTS*/', faces.join('\n'));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const overflow = await page.evaluate(() =>
  [...document.querySelectorAll('.page')].map((p, i) => {
    const limit = p.getBoundingClientRect().bottom - 18 * 3.78; // content must end above the footer (≈18 mm)
    const worst = Math.max(...[...p.querySelectorAll('*')].filter((e) => !e.closest('.foot, .bottom')).map((e) => e.getBoundingClientRect().bottom));
    return worst > limit ? `page ${i + 1} overflows by ${Math.round((worst - limit) / 3.78)} mm` : null;
  }).filter(Boolean));
const out = path.join(dir, 'talafi-solution-ar.pdf');
await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log(overflow.length ? overflow.join('\n') : 'no page overflows');
console.log(out.replace(path.resolve(here, '..', '..', '..'), '<repo>'));
