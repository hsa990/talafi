// Reproducible screenshot set from the synthetic demo tenant only. Resets the demo tenant before and after.
// Usage: node scripts/screenshots.mjs   (needs `npm run dev` running). Output: artifacts/screenshots/*.png
// SHOT_DPR=2 renders at 2x pixel density (slides, print); SHOT_OUT=<dir> writes elsewhere (e.g. presentation/assets).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, request } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOT_OUT ? path.resolve(process.env.SHOT_OUT) : path.resolve(here, '..', '..', '..', 'artifacts', 'screenshots');
const DPR = Number(process.env.SHOT_DPR ?? 1);
const BASE = 'http://localhost:3000';
const H = { origin: BASE };
fs.mkdirSync(OUT, { recursive: true });
const reset = () => execFileSync('npx', ['tsx', 'scripts/seed.ts', '--reset'], { cwd: path.resolve(here, '..'), stdio: 'ignore' });
const browser = await chromium.launch();
const log = [];

async function api(role, key) {
  const c = await request.newContext({ baseURL: BASE });
  const r = await c.post('/api/v1/auth/demo', { data: { role, userKey: key }, headers: H });
  if (!r.ok()) throw new Error(`sign-in ${role}: ${r.status()}`);
  return c;
}
async function shot(name, role, key, url, { w = 1440, h = 900, locale = 'en', full = false, before } = {}) {
  const a = await api(role, key);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, storageState: await a.storageState() });
  await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: BASE }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  if (before) await before(page);
  await page.waitForTimeout(250);
  const file = `${name}-${locale}-${w}.png`;
  await page.screenshot({ path: path.join(OUT, file), fullPage: full });
  log.push({ file, role: key, url, errors: errors.length });
  if (errors.length) console.warn(file, errors);
  await ctx.close();
  await a.dispose();
}

console.log('resetting demo tenant…');
reset();

// 1. Morning state: control tower, reconciliation, orders, risk ranking, reports, lab, admin.
for (const locale of ['en', 'ar']) {
  await shot('01-control-tower', 'OPS_MANAGER', 'manager', '/control-tower', { locale });
  await shot('02-reconciliation', 'INVENTORY_CONTROLLER', 'controller', '/reconciliation', { locale });
  await shot('03-order-exposure', 'OPS_MANAGER', 'manager', '/orders', { locale });
}
for (const w of [1920, 1280, 768]) await shot('01-control-tower', 'OPS_MANAGER', 'manager', '/control-tower', { w, h: w === 768 ? 1024 : w === 1920 ? 1080 : 800 });
await shot('01-control-tower', 'OPS_MANAGER', 'manager', '/control-tower', { w: 390, h: 844 });
await shot('03-order-exposure-client', 'CLIENT_VIEWER', 'client', '/orders');
await shot('04-risk-ranking', 'INVENTORY_CONTROLLER', 'controller', '/predict');

// 2. Plan: controller proposes, supervisor approves (real API, CP-SAT solve).
const ctrl = await api('INVENTORY_CONTROLLER', 'controller');
const plan = await (await ctrl.post('/api/v1/plans', { data: { policy: 'DETERMINISTIC', budgetMins: 180 }, headers: H })).json();
await shot('05-plan-proposed', 'SUPERVISOR', 'supervisor', '/priority', { full: true });
await shot('05-plan-proposed', 'SUPERVISOR', 'supervisor', '/priority', { locale: 'ar' });
const sup = await api('SUPERVISOR', 'supervisor');
await sup.post(`/api/v1/plans/${plan.id}/approve`, { data: { reason: 'Covers the largest pick-time risk within today\'s 180 counting minutes.' }, headers: H });
await shot('05-plan-approved', 'INVENTORY_CONTROLLER', 'controller', '/priority', { w: 1280, h: 800 });

// 3. Floor operator, phone: task list and a blind count screen (no expected quantity).
await shot('06-field-tasks', 'FLOOR_OPERATOR', 'operator', '/field', { w: 390, h: 844 });
await shot('06-field-tasks', 'FLOOR_OPERATOR', 'operator', '/field', { w: 390, h: 844, locale: 'ar' });
for (const locale of ['en', 'ar']) await shot('07-blind-count', 'FLOOR_OPERATOR', 'operator', '/field', { w: 390, h: 844, locale, before: async (p) => { await p.locator('main li button:enabled').first().click(); await p.waitForLoadState('networkidle'); } });

// 4. Exceptions and one case.
await shot('08-exceptions', 'INVENTORY_CONTROLLER', 'controller', '/exceptions');
const { cases } = await (await ctrl.get('/api/v1/cases?state=open')).json();
const c = cases[0];
await shot('09-case-detail', 'INVENTORY_CONTROLLER', 'controller', `/exceptions/${c.id}`, { full: true });
await shot('09-case-detail', 'INVENTORY_CONTROLLER', 'controller', `/exceptions/${c.id}`, { locale: 'ar' });
await shot('09-case-detail', 'INVENTORY_CONTROLLER', 'controller', `/exceptions/${c.id}`, { w: 768, h: 1024 });

// 5. Learn and system.
await shot('10-reports', 'OPS_MANAGER', 'manager', '/insights');
await shot('11-policy-lab', 'OPS_MANAGER', 'manager', '/lab', { full: true });
await shot('11-policy-lab', 'OPS_MANAGER', 'manager', '/lab', { locale: 'ar' });
await shot('12-admin', 'TENANT_ADMIN', 'admin', '/admin');

// 6. Shift agent (scenario I): morning plan approved, a count deferred, an urgent order imported,
//    then the controller runs the agent from the page and a supervisor reviews the proposal.
reset();
execFileSync('node', ['scripts/scenario-disruption.mjs'], { cwd: path.resolve(here, '..'), stdio: 'ignore' });
await shot('13-shift-agent', 'INVENTORY_CONTROLLER', 'controller', '/agent', {
  full: true,
  before: async (p) => {
    await p.getByRole('button', { name: 'Run shift agent' }).first().click();
    await p.getByRole('list', { name: 'Steps of this run' }).getByText('Decision').first().waitFor({ timeout: 60000 });
    await p.waitForLoadState('networkidle');
  },
});
await shot('13-shift-agent', 'INVENTORY_CONTROLLER', 'controller', '/agent', { locale: 'ar', full: true });
await shot('13-shift-agent', 'INVENTORY_CONTROLLER', 'controller', '/agent', { w: 390, h: 844 });
await shot('14-plan-replan', 'SUPERVISOR', 'supervisor', '/priority');

await browser.close();
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ note: 'Synthetic demo data only. Generated by apps/web/scripts/screenshots.mjs.', generatedAt: new Date().toISOString(), shots: log }, null, 2));
console.log('resetting demo tenant…');
reset();
console.log(`${log.length} screenshots in artifacts/screenshots; console errors: ${log.reduce((a, s) => a + s.errors, 0)}`);
