// Dev screenshot helper: node scripts/shot.mjs <role> <path> <out.png> [width] [height] [locale]
import { chromium } from '@playwright/test';
const [role, path, out, w = '1440', h = '900', locale = 'en'] = process.argv.slice(2);
const base = 'http://localhost:3000';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: base }]);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
if (role !== 'none') {
  await page.goto(base + '/demo');
  const r = await page.request.post(base + '/api/v1/auth/demo', { data: { role: role.split(':')[0], userKey: role.split(':')[1] }, headers: { origin: base } });
  if (!r.ok()) console.log('demo login failed', r.status(), await r.text());
}
await page.goto(base + path, { waitUntil: 'networkidle' });
await page.screenshot({ path: out, fullPage: process.env.FULL === '1' });
console.log('shot', out, errors.length ? 'ERRORS: ' + errors.join(' | ').slice(0, 800) : 'no console errors');
await browser.close();
