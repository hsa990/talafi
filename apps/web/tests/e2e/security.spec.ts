import { expect, request, test } from '@playwright/test';
import { as, BASE, keysOf, ORIGIN } from './helpers';

const LEAK_KEYS = ['systemQty', 'systemQtyAtCount', 'expectedQty', 'expected', 'erpQty', 'wmsQty', 'recordedQty', 'quantity'];

test.describe('authentication and error shape', () => {
  test('unauthenticated API calls get 401 with the standard error shape', async () => {
    const ctx = await request.newContext({ baseURL: BASE });
    const r = await ctx.get('/api/v1/cases');
    expect(r.status()).toBe(401);
    const b = await r.json();
    expect(b).toMatchObject({ code: expect.any(String), message: expect.any(String), requestId: expect.any(String) });
  });
  test('a forged session cookie is rejected', async () => {
    const ctx = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { cookie: 'talafi_session=forged-token-value' } });
    expect((await ctx.get('/api/v1/cases')).status()).toBe(401);
  });
  test('cross-site mutations are blocked even with a valid session', async () => {
    const ctx = await as('INVENTORY_CONTROLLER', 'controller');
    const r = await ctx.post('/api/v1/reconciliation/run', { data: {}, headers: { origin: 'https://evil.example' } });
    expect(r.status()).toBe(403);
    expect((await r.json()).code).toBe('CSRF');
  });
});

test.describe('blind counts', () => {
  test('a floor operator never receives a recorded or expected quantity', async () => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    const tasks = await op.get('/api/v1/field/tasks');
    expect(tasks.ok()).toBeTruthy();
    const body = await tasks.json();
    const keys = keysOf(body);
    for (const k of LEAK_KEYS) expect(keys.has(k), `field tasks leaked "${k}"`).toBeFalsy();
  });
  test('a floor operator cannot read reconciliation, cases, orders or predictions', async () => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    for (const path of ['/api/v1/reconciliation/export', '/api/v1/cases', '/api/v1/plans', '/api/v1/lab/runs', '/api/v1/admin/audit']) {
      expect((await op.get(path)).status(), path).toBe(403);
    }
  });
  test('the operator HTML pages do not contain recorded quantities', async ({ browser }) => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    const ctx = await browser.newContext({ storageState: await op.storageState() });
    const page = await ctx.newPage();
    await page.goto('/field');
    const html = await page.content();
    for (const k of ['systemQty', 'erpQty', 'wmsQty', 'expectedQty']) expect(html.includes(k), k).toBeFalsy();
  });
});

test.describe('server owns tenant, role and approval state', () => {
  test('client-sent role or tenant in a body does not escalate privileges', async () => {
    const op = await as('FLOOR_OPERATOR', 'operator');
    const r = await op.post('/api/v1/plans', { data: { policy: 'DETERMINISTIC', budgetMins: 60, role: 'SUPERVISOR', tenantId: '00000000-0000-0000-0000-000000000000' }, headers: ORIGIN });
    expect(r.status()).toBe(403);
  });
  test('a client viewer gets null book quantities and no reconciliation access', async ({ browser }) => {
    const cv = await as('CLIENT_VIEWER', 'client');
    expect((await cv.get('/api/v1/reconciliation/export')).status()).toBe(403);
    expect((await cv.get('/api/v1/cases?state=all')).ok()).toBeTruthy(); // own client only, enforced server-side
    const ctx = await browser.newContext({ storageState: await cv.storageState() });
    const page = await ctx.newPage();
    await page.goto('/orders');
    const html = await page.content();
    expect(html).not.toMatch(/\\?"erp\\?":\s*\d/);
    expect(html).not.toMatch(/\\?"wms\\?":\s*\d/);
  });
  test('a plan proposer cannot approve their own plan', async () => {
    const ctrl = await as('INVENTORY_CONTROLLER', 'controller');
    const created = await ctrl.post('/api/v1/plans', { data: { policy: 'DETERMINISTIC', budgetMins: 60 }, headers: ORIGIN });
    expect(created.ok()).toBeTruthy();
    const { id } = await created.json();
    // Controller is not an approver at all.
    expect((await ctrl.post(`/api/v1/plans/${id}/approve`, { data: {}, headers: ORIGIN })).status()).toBe(403);
  });
  test('a supervisor who drafts a correction cannot approve it (segregation of duties)', async () => {
    const sup = await as('SUPERVISOR', 'supervisor');
    const { cases } = await (await sup.get('/api/v1/cases?state=open')).json();
    let target: { id: string; version: number } | null = null;
    for (const c of cases.filter((x: { state: string }) => x.state === 'OPEN')) {
      const d = await (await sup.get(`/api/v1/cases/${c.id}`)).json();
      let v = d.case.version;
      const tri = await sup.post(`/api/v1/cases/${c.id}/transition`, { data: { to: 'TRIAGED', version: v }, headers: ORIGIN });
      if (!tri.ok()) continue;
      v = (await tri.json()).version;
      const inv = await sup.post(`/api/v1/cases/${c.id}/transition`, { data: { to: 'INVESTIGATION', version: v }, headers: ORIGIN });
      if (inv.ok()) { target = { id: c.id, version: (await inv.json()).version }; break; }
    }
    expect(target, 'a digital-only case that can go straight to investigation').not.toBeNull();
    const t = target!;
    const prop = await sup.post(`/api/v1/cases/${t.id}/proposals`, { data: { source: 'ERP', deltaQty: -1, reason: 'E2E segregation test draft', version: t.version }, headers: ORIGIN });
    expect(prop.ok(), await prop.text()).toBeTruthy();
    const after = (await (await sup.get(`/api/v1/cases/${t.id}`)).json()).case;
    let v = after.version;
    // Drafting a proposal moves the case to CORRECTION_PROPOSED; submitting puts it in AWAITING_APPROVAL.
    for (const to of after.state === 'CORRECTION_PROPOSED' ? ['AWAITING_APPROVAL'] : ['CORRECTION_PROPOSED', 'AWAITING_APPROVAL']) {
      const r = await sup.post(`/api/v1/cases/${t.id}/transition`, { data: { to, version: v }, headers: ORIGIN });
      expect(r.ok(), `${to}: ${await r.text()}`).toBeTruthy();
      v = (await r.json()).version;
    }
    const approve = await sup.post(`/api/v1/cases/${t.id}/transition`, { data: { to: 'SOURCE_ACTION_PENDING', version: v, reason: 'Trying to approve my own draft' }, headers: ORIGIN });
    expect(approve.status()).toBe(403);
    expect((await approve.json()).code).toBe('SELF_APPROVAL_FORBIDDEN');
  });
  test('a tenant admin cannot approve corrections (admin does not bypass safety)', async () => {
    const admin = await as('TENANT_ADMIN', 'admin');
    const sup = await as('SUPERVISOR', 'supervisor');
    const { cases } = await (await sup.get('/api/v1/cases?state=open')).json();
    const awaiting = cases.find((c: { state: string }) => c.state === 'AWAITING_APPROVAL');
    test.skip(!awaiting, 'no case awaiting approval');
    const d = await (await sup.get(`/api/v1/cases/${awaiting.id}`)).json();
    const r = await admin.post(`/api/v1/cases/${awaiting.id}/transition`, { data: { to: 'SOURCE_ACTION_PENDING', version: d.case.version, reason: 'Admin override attempt' }, headers: ORIGIN });
    expect(r.status()).toBe(403);
  });
  test('stale versions are rejected (optimistic concurrency)', async () => {
    const sup = await as('SUPERVISOR', 'supervisor');
    const { cases } = await (await sup.get('/api/v1/cases?state=open')).json();
    const c = cases.find((x: { state: string }) => x.state === 'OPEN');
    const d = await (await sup.get(`/api/v1/cases/${c.id}`)).json();
    const r = await sup.post(`/api/v1/cases/${c.id}/transition`, { data: { to: 'TRIAGED', version: d.case.version + 7 }, headers: ORIGIN });
    expect(r.status()).toBe(409);
    expect((await r.json()).code).toBe('STALE_VERSION');
  });
});

test.describe('shift agent boundaries', () => {
  test('floor operators and client viewers cannot run or read the agent; cross-site runs are refused', async () => {
    for (const [role, key] of [['FLOOR_OPERATOR', 'operator'], ['CLIENT_VIEWER', 'client']] as const) {
      const c = await as(role, key);
      expect((await c.post('/api/v1/agent/runs', { data: {}, headers: ORIGIN })).status()).toBe(403);
      expect((await c.get('/api/v1/agent')).status()).toBe(403);
    }
    const ctrl = await as('INVENTORY_CONTROLLER', 'controller');
    expect((await ctrl.post('/api/v1/agent/runs', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  });
});

