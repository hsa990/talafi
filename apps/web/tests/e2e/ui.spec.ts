import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { as } from './helpers';

const PAGES: [string, string, string][] = [
  ['OPS_MANAGER', 'manager', '/control-tower'],
  ['INVENTORY_CONTROLLER', 'controller', '/reconciliation'],
  ['OPS_MANAGER', 'manager', '/orders'],
  ['INVENTORY_CONTROLLER', 'controller', '/priority'],
  ['INVENTORY_CONTROLLER', 'controller', '/agent'],
  ['INVENTORY_CONTROLLER', 'controller', '/exceptions'],
  ['INVENTORY_CONTROLLER', 'controller', '/predict'],
  ['OPS_MANAGER', 'manager', '/insights'],
  ['OPS_MANAGER', 'manager', '/lab'],
  ['TENANT_ADMIN', 'admin', '/admin'],
  ['FLOOR_OPERATOR', 'operator', '/field'],
  ['CLIENT_VIEWER', 'client', '/orders'],
  ['SUPERVISOR', 'supervisor', '/returns'],
  ['INVENTORY_CONTROLLER', 'controller', '/copilot'],
];

test('demo entry lists every role and signs in', async ({ page }) => {
  await page.goto('/demo');
  await expect(page.getByText('Synthetic demo data').first()).toBeVisible();
  await page.getByRole('button', { name: /Operations manager/i }).first().click();
  await page.waitForURL('**/control-tower');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

for (const locale of ['en', 'ar'] as const) {
  for (const [role, key, path] of PAGES) {
    test(`${path} as ${key} (${locale}): renders, no console errors, no serious axe violations`, async ({ browser }) => {
      const api = await as(role, key);
      const ctx = await browser.newContext({ storageState: await api.storageState(), locale: locale === 'ar' ? 'ar-SA' : 'en-US' });
      await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: process.env.E2E_URL ?? 'http://localhost:3000' }]);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('h1').first()).toBeVisible();
      if (locale === 'ar') await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      // Untranslated keys render as dotted paths such as "plan.title".
      const text = await page.locator('main').innerText();
      expect(text, 'raw i18n key on page').not.toMatch(/\b(?:apiError|tower|recon|plan|case|cases|field|predict|lab|reports|admin|enum|feature|policy|metric|agent|returns|copilot|present)\.[a-zA-Z_]+\b/);
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} nodes (${v.nodes[0]?.target.join(' ')})`)).toEqual([]);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}

// Presentation Mode and Judge Evidence Mode are public, full-screen surfaces outside the app shell.
for (const locale of ['en', 'ar'] as const) {
  for (const path of ['/presentation', '/judges']) {
    test(`${path} (${locale}): renders, no console errors, no serious axe violations`, async ({ browser }) => {
      const ctx = await browser.newContext({ locale: locale === 'ar' ? 'ar-SA' : 'en-US', viewport: { width: 1920, height: 1080 } });
      await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: process.env.E2E_URL ?? 'http://localhost:3000' }]);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => localStorage.removeItem('talafi.presentation.v1'));
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await page.waitForTimeout(700);
      if (locale === 'ar') await expect(page.locator('[dir="rtl"]').first()).toBeAttached();
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} nodes (${v.nodes[0]?.target.join(' ')})`)).toEqual([]);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
