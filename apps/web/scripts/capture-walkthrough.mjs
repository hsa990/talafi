/**
 * Capture the Scene 04 replay: runs the presentation walkthrough against a FRESH demo tenant over HTTP
 * (the same calls Presentation Mode makes) and stores the server's responses as the labelled replay used
 * when the live server is unreachable. Run `npm run demo:reset` first, then:
 *   node scripts/capture-walkthrough.mjs            (TALAFI_URL defaults to http://localhost:3000)
 * Afterwards reset the demo again so the live walkthrough starts fresh.
 */
import fs from 'node:fs';
import { request } from '@playwright/test';
const B = process.env.TALAFI_URL ?? 'http://localhost:3000', H = { origin: B };
const c = await request.newContext({ baseURL: B });
const s = await c.post('/api/v1/auth/demo', { data: { role: 'INVENTORY_CONTROLLER', userKey: 'controller' }, headers: H });
if (!s.ok()) throw new Error(`demo sign-in failed: ${s.status()}`);
const state = await (await c.get('/api/v1/demo/walkthrough')).json();
if (!state.fresh) throw new Error('Demo is not fresh. Run npm run demo:reset first.');
const results = {};
for (const step of ['risk', 'plan', 'count', 'investigate', 'correct']) {
  const r = await c.post('/api/v1/demo/walkthrough', { data: { step }, headers: H });
  const j = await r.json();
  if (!r.ok()) throw new Error(`${step}: ${r.status()} ${j.message}`);
  results[step] = j.result;
  console.log(step, `${j.ms} ms`);
}
const out = { kind: 'TALAFI_WALKTHROUGH_REPLAY', synthetic: true, capturedAt: new Date().toISOString(), source: B.includes('localhost') ? 'local' : 'hosted', results };
fs.writeFileSync(new URL('../lib/presentation/replay.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log('saved lib/presentation/replay.json');
