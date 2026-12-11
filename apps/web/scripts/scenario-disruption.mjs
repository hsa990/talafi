/**
 * Scenario I (synthetic): mid-shift disruption on the demo tenant, driven over HTTP as each real role.
 * Resets nothing itself; run `npm run demo:reset` first. Stops before the agent runs unless --run.
 *   1. controller proposes the morning plan, supervisor approves it
 *   2. each operator submits their first count; Omar defers his second for safety
 *   3. controller imports an urgent order (fixtures/demo/orders_urgent_2026-12-11.csv)
 *   4. (--run) controller runs the shift agent; prints the persisted outcome
 */
import { request } from '@playwright/test';
const B = process.env.TALAFI_URL ?? 'http://localhost:3000', H = { origin: B };
const ctx = {};
async function as(role, userKey) {
  if (ctx[userKey]) return ctx[userKey];
  const c = await request.newContext({ baseURL: B });
  const r = await c.post('/api/v1/auth/demo', { data: { role, userKey }, headers: H });
  if (!r.ok()) throw new Error(`sign-in ${userKey}: ${r.status()}`);
  return (ctx[userKey] = c);
}
async function call(c, method, url, data) {
  const r = await c.fetch(url, { method, data, headers: H });
  const ct = r.headers()['content-type'] || '';
  const b = ct.includes('json') ? await r.json() : await r.text();
  if (r.status() >= 400) throw new Error(`${method} ${url}: ${r.status()} ${JSON.stringify(b).slice(0, 200)}`);
  return b;
}
const ctrl = await as('INVENTORY_CONTROLLER', 'controller');
const sup = await as('SUPERVISOR', 'supervisor');
const plan = await call(ctrl, 'POST', '/api/v1/plans', { policy: 'DETERMINISTIC' });
await call(sup, 'POST', `/api/v1/plans/${plan.id}/approve`, { reason: 'Morning plan reviewed' });
console.log('morning plan approved', plan.id);
for (const key of ['operator', 'operator2']) {
  const op = await as('FLOOR_OPERATOR', key);
  const list = await call(op, 'GET', '/api/v1/field/tasks');
  const tasks = (list.tasks ?? list).filter((t) => t.status === 'ASSIGNED');
  const [a, b] = tasks;
  const s = await call(op, 'POST', `/api/v1/field/tasks/${a.id}/start`, { version: a.version });
  await call(op, 'POST', `/api/v1/field/tasks/${a.id}/count`, { observedQty: 5, uom: a.sku.uom, checks: a.safetyChecks, idempotencyKey: `scenario-i-${a.id}`, version: s.version ?? a.version + 1 });
  console.log(`${key} counted ${a.location.code}`);
  if (key === 'operator' && b) {
    await call(op, 'POST', `/api/v1/field/tasks/${b.id}/defer`, { reason: 'Forklift working in the aisle' });
    console.log(`${key} deferred ${b.location.code} for safety`);
  }
}
const csv = await call(ctrl, 'GET', '/api/v1/imports/sample?file=orders_urgent_2026-12-11.csv');
const imp = await call(ctrl, 'POST', '/api/v1/imports', { kind: 'ORDERS', fileName: 'orders_urgent_2026-12-11.csv', text: csv });
console.log('urgent order imported', imp.status);
if (process.argv.includes('--run')) {
  const r = await call(ctrl, 'POST', '/api/v1/agent/runs', {});
  console.log(JSON.stringify(r, null, 1));
}
