import { expect, test } from '@playwright/test';
import { as } from './helpers';

// Layout sweep across the sizes the brief names: no horizontal overflow, EN and AR. Screenshots go to VP_OUT when set.
const SIZES = [[1920, 1080], [1440, 900], [1280, 720], [820, 1180], [390, 844]] as const;
const PAGES: [string | null, string | null, string][] = [
  [null, null, '/presentation'],
  [null, null, '/judges'],
  ['OPS_MANAGER', 'manager', '/control-tower'],
  ['INVENTORY_CONTROLLER', 'controller', '/exceptions'],
  ['INVENTORY_CONTROLLER', 'controller', '/copilot'],
  ['SUPERVISOR', 'supervisor', '/returns'],
  ['FLOOR_OPERATOR', 'operator', '/field'],
];

for (const locale of ['en', 'ar'] as const) {
  for (const [role, key, path] of PAGES) {
    test(`${path} (${locale}) fits every viewport`, async ({ browser }) => {
      const storageState = role ? await (await as(role, key!)).storageState() : undefined;
      for (const [w, h] of SIZES) {
        const ctx = await browser.newContext({ storageState, viewport: { width: w, height: h } });
        await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: process.env.E2E_URL ?? 'http://localhost:3000' }]);
        const page = await ctx.newPage();
        await page.goto(path);
        await page.waitForTimeout(500);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `${path} ${locale} ${w}x${h} overflows by ${over}px`).toBeLessThanOrEqual(1);
        if (process.env.VP_OUT) await page.screenshot({ path: `${process.env.VP_OUT}/${path.slice(1)}-${locale}-${w}.png` });
        await ctx.close();
      }
    });
  }
}
