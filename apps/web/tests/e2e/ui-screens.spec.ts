import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { as, ORIGIN } from './helpers';

// Hero screens that the route sweep in ui.spec.ts cannot reach by URL alone:
// sign-in, a case waiting on a blind count, and the operator's blind-count screen. Both languages.

async function open(browser: Browser, locale: 'en' | 'ar', role?: string, key?: string) {
  const api = role ? await as(role, key) : null;
  const ctx = await browser.newContext({ ...(api ? { storageState: await api.storageState() } : {}), locale: locale === 'ar' ? 'ar-SA' : 'en-US' });
  await ctx.addCookies([{ name: 'talafi_locale', value: locale, url: process.env.E2E_URL ?? 'http://localhost:3000' }]);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors };
}

async function assertClean(page: Page, locale: 'en' | 'ar', errors: string[]) {
  if (locale === 'ar') await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const text = await page.locator('body').innerText();
  expect(text, 'raw i18n key on page').not.toMatch(/\b(?:apiError|tower|recon|plan|case|cases|field|login|demo|enum|block)\.[a-zA-Z_]+\b/);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.length} nodes (${v.nodes[0]?.target.join(' ')})`)).toEqual([]);
  expect(errors).toEqual([]);
}

let waitingCaseId = '';

test.beforeAll(async () => {
  // A supervisor-approved plan puts linked cases into "Count assigned" and gives operators tasks.
  const ctrl = await as('INVENTORY_CONTROLLER', 'controller');
  const sup = await as('SUPERVISOR', 'supervisor');
  const p = await ctrl.post('/api/v1/plans', { data: { policy: 'DETERMINISTIC', budgetMins: 180 }, headers: ORIGIN });
  expect(p.ok()).toBeTruthy();
  const { id } = await p.json();
  const a = await sup.post(`/api/v1/plans/${id}/approve`, { data: { reason: 'E2E screen check' }, headers: ORIGIN });
  expect(a.ok()).toBeTruthy();
  const cases = await (await ctrl.get('/api/v1/cases?state=open')).json();
  const list = (cases.cases ?? cases) as { id: string; state: string }[];
  waitingCaseId = list.find((c) => c.state === 'VERIFICATION_ASSIGNED')?.id ?? '';
  expect(waitingCaseId, 'a case waiting on a count').not.toBe('');
});

for (const locale of ['en', 'ar'] as const) {
  test(`sign-in page (${locale}): accessible, translated`, async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, locale);
    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await assertClean(page, locale, errors);
    await ctx.close();
  });

  test(`case waiting on a count (${locale}): names who counts where, accessible`, async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, locale, 'INVENTORY_CONTROLLER', 'controller');
    await page.goto(`/exceptions/${waitingCaseId}`);
    await expect(page.locator('h1').first()).toBeVisible();
    const waiting = page.getByRole('list', { name: locale === 'en' ? 'Waiting for a blind count' : 'بانتظار عدّ أعمى' });
    await expect(waiting).toBeVisible();
    await expect(waiting).toContainText(locale === 'en' ? 'is assigned to blind-count' : 'مكلَّف بالعدّ الأعمى');
    await expect(page.getByText(locale === 'en' ? 'No action is available at this stage.' : 'لا يوجد إجراء متاح في هذه المرحلة.')).toHaveCount(0);
    await assertClean(page, locale, errors);
    await ctx.close();
  });

  test(`blind-count screen on a phone (${locale}): safety gate, accessible`, async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, locale, 'FLOOR_OPERATOR', 'operator');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/field');
    await page.locator('main li button:enabled').first().click();
    const submit = page.getByRole('button', { name: locale === 'en' ? 'Submit count' : 'أرسل العدّ' });
    await expect(submit).toBeVisible();
    await expect(submit).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll at 390px').toBe(true);
    await assertClean(page, locale, errors);
    await ctx.close();
  });
}

test('shift agent from the page (en): every step recorded, a decision shown, nothing approved', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'en', 'INVENTORY_CONTROLLER', 'controller');
  await page.goto('/agent');
  await page.getByRole('button', { name: 'Run shift agent' }).first().click();
  const steps = page.getByRole('list', { name: 'Steps of this run' });
  await expect(steps.getByText('Decision').first()).toBeVisible({ timeout: 60_000 });
  await expect(steps).toContainText('Read what changed this shift');
  await expect(steps).toContainText('Solve a plan option');
  await expect(page.getByText(/Plan proposed|No change needed/).first()).toBeVisible();
  await expect(page.getByText('Carry on unchanged')).toBeVisible();
  // The agent never approves: a proposed plan is still a draft waiting for a supervisor.
  if (await page.getByText('Waiting for a supervisor').count()) {
    const sup = await as('SUPERVISOR', 'supervisor');
    const plan = (await (await sup.get('/api/v1/plans')).json()).plan;
    expect(plan.status).toBe('DRAFT');
  }
  await assertClean(page, 'en', errors);
  await ctx.close();
});

