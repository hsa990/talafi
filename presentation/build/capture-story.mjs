// Captures the real product screens for the deck's product slide (scene 4) and the evidence slides.
// It runs the same five walkthrough steps Presentation Mode runs (risk, plan, count, investigate, correct)
// against a FRESH synthetic demo tenant, and screenshots the product pages between steps, as the
// people who would see them. It also records where key rows sit, so the slides can crop and highlight.
//
// Run with the app running locally (npm run dev), from the repo root:
//   node presentation/build/capture-story.mjs
// The demo tenant is reset before and after. Output: presentation/assets/story/*.png + boxes.json
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '..', '..', 'apps', 'web');
const { chromium, request } = createRequire(path.join(web, 'package.json'))('@playwright/test');
const OUT = path.resolve(here, '..', 'assets', 'story');
const BASE = process.env.TALAFI_URL ?? 'http://localhost:3000';
const H = { origin: BASE };
fs.mkdirSync(OUT, { recursive: true });
const reset = () => execFileSync('npx', ['tsx', 'scripts/seed.ts', '--reset'], { cwd: web, stdio: 'ignore' });
const boxes = {};
const browser = await chromium.launch();

async function api(role, key) {
  const c = await request.newContext({ baseURL: BASE });
  const r = await c.post('/api/v1/auth/demo', { data: { role, userKey: key }, headers: H });
  if (!r.ok()) throw new Error(`sign-in ${role}: ${r.status()}`);
  return c;
}

// mark: [{ id, text }] records the bounding box (CSS px) of the row/card holding that text.
async function shot(name, role, key, url, { w = 1440, h = 900, locale = 'en', before, mark = [], full = false } = {}) {
  const a = await api(role, key);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, storageState: await a.storageState() });
  await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: BASE }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  if (before) await before(page);
  await page.waitForTimeout(300);
  const file = `${name}-${locale}.png`;
  for (const m of mark) {
    const el = page.getByText(m.text, { exact: false }).first();
    if (await el.count()) {
      const row = el.locator('xpath=ancestor-or-self::*[self::tr or self::li or @data-row or self::article][1]');
      const target = (await row.count()) ? row : el;
      await target.scrollIntoViewIfNeeded();
      const b = await target.boundingBox();
      if (b) (boxes[file] ??= {})[m.id] = { x: b.x, y: b.y, w: b.width, h: b.height, vw: w, vh: h };
    }
  }
  await page.screenshot({ path: path.join(OUT, file), fullPage: full });
  if (errors.length) console.warn(file, 'console errors:', errors.length);
  console.log('shot', file);
  await ctx.close();
  await a.dispose();
}

console.log('resetting demo tenant…');
reset();
const ctrl = await api('INVENTORY_CONTROLLER', 'controller');
const state = await (await ctrl.get('/api/v1/demo/walkthrough')).json();
if (!state.fresh) throw new Error('Demo is not fresh after reset.');
const step = async (s) => {
  const r = await ctrl.post('/api/v1/demo/walkthrough', { data: { step: s }, headers: H });
  const j = await r.json();
  if (!r.ok()) throw new Error(`${s}: ${r.status()} ${j.message}`);
  console.log('step', s, `${j.ms} ms`);
  return j.result;
};

for (const locale of ['en', 'ar']) {
  // 0. Morning: the hidden discrepancy. ERP and WMS agree; the shelf is unknown; the model ranks it.
  await shot('a-reconciliation', 'INVENTORY_CONTROLLER', 'controller', '/reconciliation', { locale, mark: [{ id: 'row', text: 'SKU-70022' }] });
  await shot('b-risk', 'INVENTORY_CONTROLLER', 'controller', '/predict', { locale, mark: [{ id: 'row', text: 'SKU-70022' }] });
  await shot('c-orders', 'OPS_MANAGER', 'manager', '/orders', { locale, mark: [{ id: 'row', text: 'SO-10022' }] });
  await shot('d-control-tower', 'OPS_MANAGER', 'manager', '/control-tower', { locale });
  await shot('e-exceptions', 'INVENTORY_CONTROLLER', 'controller', '/exceptions', { locale });
  await shot('f-insights', 'OPS_MANAGER', 'manager', '/insights', { locale });
}

await step('risk');
await step('plan');
for (const locale of ['en', 'ar']) {
  await shot('g-plan', 'SUPERVISOR', 'supervisor', '/priority', { locale, mark: [{ id: 'row', text: 'M-06-01' }] });
}
// The walkthrough's plan stays proposed (its count step records Omar's count on the server), so the phone
// screen used on the slide is the real blind-count screen from scripts/screenshots.mjs (07-blind-count).

await step('count');
const inv = await step('investigate');
for (const locale of ['en', 'ar']) await shot('j-case-investigation', 'INVENTORY_CONTROLLER', 'controller', `/exceptions/${inv.caseId}`, { locale, full: true });
await step('correct');
for (const locale of ['en', 'ar']) {
  await shot('k-case-approved', 'INVENTORY_CONTROLLER', 'controller', `/exceptions/${inv.caseId}`, { locale, full: true });
  await shot('l-orders-after', 'OPS_MANAGER', 'manager', '/orders', { locale, mark: [{ id: 'row', text: 'SO-10022' }] });
}

fs.writeFileSync(path.join(OUT, 'boxes.json'), JSON.stringify({ note: 'Synthetic demo tenant. CSS px at the capture viewport; images are 2x.', capturedAt: new Date().toISOString(), caseId: inv.caseId, boxes }, null, 1));
await browser.close();
console.log('resetting demo tenant…');
reset();
