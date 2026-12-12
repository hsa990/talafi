import { expect, test, type Page } from '@playwright/test';
import { as, keysOf, ORIGIN } from './helpers';

const KEY = 'talafi.presentation.v1';
type Saved = { v: number; scene: number; step: number; locale: 'en' | 'ar'; away?: boolean };
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY) as Promise<Saved | null>;

test.describe('Presentation Mode', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/presentation');
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
    await page.reload();
    await expect(page.getByRole('toolbar', { name: 'Presentation controls' }).or(page.locator('[aria-label="Presentation controls"]'))).toBeAttached();
  });

  test('advances only when the presenter acts, and never on its own', async ({ page }) => {
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await saved(page))?.step).toBe(1);
    const before = await saved(page);
    await page.waitForTimeout(3000);
    expect(await saved(page)).toMatchObject({ scene: before!.scene, step: before!.step });
    await page.keyboard.press('4');
    await expect.poll(async () => (await saved(page))?.scene).toBe(3);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await saved(page))?.scene).toBe(2);
  });

  test('switching language keeps the current scene and step', async ({ page }) => {
    await page.keyboard.press('3');
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await saved(page))?.step).toBe(1);
    await page.keyboard.press('l');
    await expect.poll(async () => (await saved(page))?.locale).toBe('ar');
    expect(await saved(page)).toMatchObject({ scene: 2, step: 1 });
    await expect(page.locator('[dir="rtl"]').first()).toBeAttached();
    await page.keyboard.press('l');
    await expect.poll(async () => (await saved(page))?.locale).toBe('en');
  });

  test('the scene counter shows seven scenes and the closing line is on scene 7', async ({ page }) => {
    await expect(page.getByText(/^1\.1 \/ 7$/)).toBeVisible();
    await page.keyboard.press('7');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect(page.getByText('Protect the next shipment, not just the inventory record.')).toBeVisible();
  });

  test('the presenter view opens with notes and a timer', async ({ page }) => {
    await page.goto('/presentation?view=presenter');
    await expect(page.getByText(/0:00|00:00/).first()).toBeVisible();
    await expect(page.getByText(/A store order for 40 grey storage boxes/)).toBeVisible();
  });
});

test.describe('Judge Evidence Mode', () => {
  test('search answers in under 3 seconds and lists every entry when cleared', async ({ page }) => {
    await page.goto('/judges');
    const box = page.getByRole('searchbox', { name: 'Search questions and evidence' }).or(page.getByPlaceholder('Search questions and evidence'));
    const t0 = Date.now();
    await box.fill('blind count');
    await expect(page.locator('li[data-id]').first()).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(3000);
    const n = await page.locator('li[data-id]').count();
    expect(n).toBeGreaterThan(0);
    await box.fill('');
    await expect.poll(() => page.locator('li[data-id]').count()).toBeGreaterThanOrEqual(15);
  });
});

test.describe('Walkthrough and Copilot access', () => {
  test('a floor operator cannot run or read the presentation walkthrough', async () => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    expect((await op.get('/api/v1/demo/walkthrough')).status()).toBe(403);
    expect((await op.post('/api/v1/demo/walkthrough', { data: { step: 'risk' }, headers: ORIGIN })).status()).toBe(403);
  });

  test('the walkthrough refuses cross-site posts', async () => {
    const c = await as('INVENTORY_CONTROLLER', 'controller');
    const r = await c.post('/api/v1/demo/walkthrough', { data: { step: 'risk' }, headers: { origin: 'https://evil.example' } });
    expect(r.status()).toBe(403);
  });

  test('a floor operator cannot use the copilot', async () => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    const r = await op.post('/api/v1/copilot', { data: { question: 'Which orders are at risk?', locale: 'en' }, headers: ORIGIN });
    expect(r.status()).toBe(403);
    const body = await r.json();
    expect(Object.keys(body)).toEqual(expect.arrayContaining(['code', 'message', 'requestId']));
  });

  test('the copilot answers from evidence, read-only, and never returns an expected count quantity field', async () => {
    const c = await as('INVENTORY_CONTROLLER', 'controller');
    const r = await c.post('/api/v1/copilot', { data: { question: 'Which open cases are there by cause?', locale: 'en', mode: 'evidence' }, headers: ORIGIN });
    expect(r.ok()).toBeTruthy();
    const body = await r.json();
    expect(body.mode).toBe('evidence');
    expect(body.toolsUsed.length).toBeGreaterThan(0);
    expect(keysOf(body).has('expectedQty')).toBe(false);
  });
});
