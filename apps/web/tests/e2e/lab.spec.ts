import { expect, test } from '@playwright/test';
import { as, ORIGIN } from './helpers';

test('a small live simulation runs through the intelligence service and is persisted', async () => {
  test.setTimeout(180_000);
  const mgr = await as('OPS_MANAGER', 'manager');
  const r = await mgr.post('/api/v1/lab/runs', { data: { seeds: [9101], regime: 'normal', horizonDays: 2, budgetMins: 60, auditMins: 20, policies: ['NONE', 'DETERMINISTIC', 'ML_ENHANCED'] }, headers: ORIGIN, timeout: 170_000 });
  expect(r.ok(), await r.text()).toBeTruthy();
  const view = await (await mgr.get('/api/v1/lab/runs')).json();
  const { id } = await r.json();
  const latest = view.live.find((x: { id: string }) => x.id === id);
  expect(latest.status).toBe('COMPLETED');
  expect(Object.keys(latest.result.summary).sort()).toEqual(['DETERMINISTIC', 'ML_ENHANCED', 'NONE']);
  expect(typeof latest.result.summary.NONE.short_lines.mean).toBe('number');
  // The saved run is what the page's conclusion is read from.
  expect(view.saved.result.experiments.normal.n_seeds).toBeGreaterThanOrEqual(20);
});

test('a floor operator cannot start simulations', async () => {
  const op = await as('FLOOR_OPERATOR', 'operator');
  expect((await op.post('/api/v1/lab/runs', { data: { seeds: [1] }, headers: ORIGIN })).status()).toBe(403);
});
