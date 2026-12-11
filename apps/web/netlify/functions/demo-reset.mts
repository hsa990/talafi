// Netlify scheduled function: resets the synthetic demo tenant every 3 hours, so the business clock
// (08:00 at reset, then real time) never drifts far from the morning the demo is built around.
// It only calls the token-protected reset route of this same site.
async function demoReset() {
  const base = process.env.URL;
  const token = process.env.DEMO_RESET_TOKEN;
  if (!base || !token) {
    console.log(JSON.stringify({ level: 'warn', msg: 'demo_reset_skipped', reason: 'URL or DEMO_RESET_TOKEN missing' }));
    return;
  }
  const r = await fetch(`${base}/api/v1/demo/reset`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
  const j = (await r.json().catch(() => ({}))) as { ms?: number; code?: string };
  console.log(JSON.stringify({ level: r.ok ? 'info' : 'error', msg: 'demo_reset_scheduled', status: r.status, ms: j.ms, code: j.code }));
}

export default demoReset;

export const config = { schedule: '0 */3 * * *' };
