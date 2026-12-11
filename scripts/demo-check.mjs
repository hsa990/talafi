// `npm run demo:check`: pre-demo rehearsal against the running app (dev or production build).
//   1. health   2. every demo account signs in   3. each role's pages render
//   4. from a clean reset: morning plan (CP-SAT or fallback) vs the largest-gap baseline
//   5. from a clean reset, N times: scenario I (mid-shift disruption) and the shift agent run
//   6. leaves a clean reset behind
// It prints what it measured. It never asserts a fixed outcome: the documented figures are shown beside the
// measured ones so a drift is visible instead of hidden. Exit code 1 on any failed step.
// Options: TALAFI_URL (default http://localhost:3000), --runs N (default 2), TALAFI_RESET_TOKEN (hosted demo).
import path from 'node:path';
import { spawn } from 'node:child_process';
import { root, run, web } from './lib.mjs';

const B = process.env.TALAFI_URL ?? 'http://localhost:3000';
const RUNS = Number(process.argv[process.argv.indexOf('--runs') + 1]) || 2;
const H = { origin: B };
let failed = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => { failed++; console.log(`  ✗ ${m}`); };
const step = (m) => console.log(`\n${m}`);

async function signIn(role, userKey) {
  const r = await fetch(B + '/api/v1/auth/demo', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ role, userKey }) });
  if (!r.ok) throw new Error(`${userKey}: HTTP ${r.status}`);
  const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { cookie, home: (await r.json()).home };
}
const api = async (s, method, url, body) => {
  const r = await fetch(B + url, { method, headers: { cookie: s.cookie, ...H, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${url}: ${r.status} ${j?.code ?? ''}`);
  return j;
};
// Local app: reset through the CLI. Hosted demo (Netlify): TALAFI_RESET_TOKEN makes it call the token-protected
// reset route of the site under test instead, since its database is not reachable from here with write access.
const RESET_TOKEN = process.env.TALAFI_RESET_TOKEN;
const reset = RESET_TOKEN
  ? async () => {
      const r = await fetch(B + '/api/v1/demo/reset', { method: 'POST', headers: { authorization: `Bearer ${RESET_TOKEN}` } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(`remote reset: HTTP ${r.status} ${j.code ?? ''}`);
      console.log(`[reset] remote reset in ${j.ms} ms`);
    }
  : () => run('reset', 'npm', ['run', '--silent', 'demo:reset'], { cwd: root });

step(`TALAFI demo check against ${B}`);
try {
  const h = await (await fetch(B + '/api/health')).json();
  (h.status === 'down' ? bad : ok)(`health: ${h.status} · database ${h.database} · demo tenant ${h.demoTenant} · intelligence ${h.intelligence} · planner ${h.planner} · commit ${h.commit ?? 'dev'}`);
  if (h.planner !== 'cpsat') console.log('    note: intelligence service not ready, so plans use the TypeScript fallback (labelled in the UI). Start it with `npm run dev`/`npm start`.');
} catch (e) {
  bad(`health endpoint unreachable (${e.message}). Is the app running? \`npm start\` or \`npm run dev\``);
  process.exit(1);
}

step('Demo accounts');
await reset();
const ACCOUNTS = [['OPS_MANAGER', 'manager'], ['INVENTORY_CONTROLLER', 'controller'], ['SUPERVISOR', 'supervisor'], ['FLOOR_OPERATOR', 'operator'], ['FLOOR_OPERATOR', 'operator2'], ['CLIENT_VIEWER', 'client'], ['TENANT_ADMIN', 'admin']];
const S = {};
for (const [role, key] of ACCOUNTS) {
  try { S[key] = await signIn(role, key); ok(`${key} (${role}) → ${S[key].home}`); } catch (e) { bad(`${key} sign-in failed: ${e.message}`); }
}

step('Pages by role');
const PAGES = { manager: ['/control-tower', '/orders', '/predict', '/insights', '/lab', '/agent'], controller: ['/reconciliation', '/priority', '/exceptions', '/agent'], supervisor: ['/priority', '/exceptions'], operator: ['/field'], client: ['/orders'], admin: ['/admin'] };
for (const [key, pages] of Object.entries(PAGES)) {
  if (!S[key]) continue;
  const res = [];
  for (const p of pages) {
    const t = Date.now();
    const r = await fetch(B + p, { headers: { cookie: S[key].cookie }, redirect: 'manual' });
    const html = r.status === 200 ? await r.text() : '';
    const good = r.status === 200 && !/Application error|Internal Server Error/.test(html);
    res.push(`${p} ${r.status} ${Date.now() - t}ms`);
    if (!good) bad(`${key} ${p}: HTTP ${r.status}`);
  }
  ok(`${key}: ${res.join(' · ')}`);
}

step('Morning plan from a clean reset (180 min, rules)');
try {
  const t = Date.now();
  await api(S.controller, 'POST', '/api/v1/plans', { policy: 'DETERMINISTIC', budgetMins: 180 });
  const v = await api(S.controller, 'GET', '/api/v1/plans');
  const p = v.plan;
  const r = p?.result ?? {};
  const covered = r.coveredLineIds?.length;
  const base = r.comparison?.largestGap?.coveredLines;
  ok(`${covered} of ${r.totalLines} order lines protected in ${r.minutesUsed} min · solver ${p?.solver} (${p?.solverStatus})${r.fallback ? ` · FALLBACK: ${r.fallback}` : ''} · largest-gap baseline ${base} · ${Date.now() - t} ms`);
  console.log('    documented (docs/demo-runbook.md): 42 of 50, baseline about 19–20');
} catch (e) { bad(`plan: ${e.message}`); }

step(`Scenario I: mid-shift disruption + shift agent, ${RUNS} run(s), each from a clean reset`);
const seen = [];
for (let i = 1; i <= RUNS; i++) {
  await reset();
  const t = Date.now();
  const out = await new Promise((res) => {
    const p = spawn(process.execPath, [path.join(web, 'scripts', 'scenario-disruption.mjs'), '--run'], { cwd: web, env: { ...process.env, TALAFI_URL: B } });
    let s = '';
    p.stdout.on('data', (d) => (s += d));
    p.stderr.on('data', (d) => (s += d));
    p.on('exit', (code) => res({ code, s }));
  });
  if (out.code !== 0) { bad(`run ${i}: scenario script failed\n${out.s.slice(-400)}`); continue; }
  try {
    const r = JSON.parse(out.s.slice(out.s.indexOf('{')));
    const o = r.outcome ?? {};
    const chosen = o.choice === 'REPLAN' ? o.replan : o.choice === 'TOP_UP' ? o.topUp : null;
    const urgent = (o.lines?.gained ?? []).filter((l) => l.orderNo?.startsWith('SO-3000')).length;
    const line = `${r.status}: ${o.staticLines} → ${chosen?.protectedLines ?? '—'} of ${o.linesInScope} lines · choice ${o.choice} · solver ${chosen?.solver ?? '—'} · urgent lines gained ${urgent} · lines given up ${o.lines?.lost?.length ?? 0} · ${Date.now() - t} ms`;
    seen.push(`${o.staticLines}->${chosen?.protectedLines}`);
    (r.status === 'PROPOSED' ? ok : bad)(`run ${i}: ${line}`);
  } catch { bad(`run ${i}: could not read the agent outcome`); }
}
if (seen.length > 1) (new Set(seen).size === 1 ? ok : bad)(`repeatable: ${[...new Set(seen)].join(' / ')}`);
console.log('    documented (docs/agent.md): PROPOSED, 38 → 41 of 52, 3 urgent lines, 1 line given up');

step('Leaving a clean demo state');
await reset();
ok('demo tenant reset: business time 08:00, nothing proposed yet');
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed. Ready to demo.');
process.exit(failed ? 1 : 0);
