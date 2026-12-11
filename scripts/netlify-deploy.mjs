// `npm run deploy:netlify`: build on this machine and publish the public synthetic demo to Netlify,
// then reset the demo tenant on the live site and print its health. Needs a one-time
// `npx netlify-cli login` + `npx netlify-cli link` and the reset token in .netlify/demo-reset-token
// (the same value as the site's DEMO_RESET_TOKEN). See DEPLOYMENT.md, "Netlify".
import fs from 'node:fs';
import path from 'node:path';
import { root, run } from './lib.mjs';

const CLI = 'netlify-cli@27.29.0';
const tokenFile = path.join(root, '.netlify', 'demo-reset-token');
const state = JSON.parse(fs.readFileSync(path.join(root, '.netlify', 'state.json'), 'utf8'));
if (!state.siteId) throw new Error('Not linked: run `npx netlify-cli link` first');

// The CLI uploads Netlify Database migrations from <cwd>/.netlify/internal, but the build (base apps/web)
// writes them to apps/web/.netlify/internal. Without this link the schema would never be applied.
const link = path.join(root, '.netlify', 'internal');
if (!fs.existsSync(link)) fs.symlinkSync(path.join('..', 'apps', 'web', '.netlify', 'internal'), link);

await run('deploy', 'npx', ['-y', CLI, 'deploy', '--prod', '--message', `TALAFI synthetic demo ${process.env.TALAFI_COMMIT ?? ''}`.trim()], { cwd: root });

const site = process.env.TALAFI_URL ?? 'https://talafi-demo.netlify.app';
if (fs.existsSync(tokenFile)) {
  const r = await fetch(`${site}/api/v1/demo/reset`, { method: 'POST', headers: { authorization: `Bearer ${fs.readFileSync(tokenFile, 'utf8').trim()}` } });
  const j = await r.json().catch(() => ({}));
  console.log(r.ok ? `[deploy] demo tenant reset on the live site in ${j.ms} ms` : `[deploy] reset failed: HTTP ${r.status} ${j.code ?? ''}`);
} else {
  console.log('[deploy] no .netlify/demo-reset-token: demo tenant not reset (the scheduled reset will do it within 3 hours)');
}
console.log('[deploy] health:', await (await fetch(`${site}/api/health`)).text());
