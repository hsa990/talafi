// `npm start`: the production build for a live demo. PostgreSQL (54329) + intelligence service (8008) + `next start`.
// Builds into apps/web/.next-build (so it never collides with `next dev`) when the build is missing, stale or --build is given.
// PORT defaults to 3000; set PORT=3100 to run beside a dev server. Reuses services that are already running.
// Local http only: COOKIE_SECURE=false unless set. Behind HTTPS set COOKIE_SECURE=true (see DEPLOYMENT.md).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { intel, portOpen, py, root, run, start, waitPort, web } from './lib.mjs';

const PORT = Number(process.env.PORT || 3000);
const DIST = '.next-build';
const kids = [];
const stopAll = () => { for (const k of kids) k.kill('SIGTERM'); setTimeout(() => process.exit(0), 1500); };
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

if (!fs.existsSync(path.join(web, '.env'))) { console.error('apps/web/.env missing. Run `npm run setup` first.'); process.exit(1); }
let commit = 'unknown';
try { commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a git checkout */ }
const env = { ...process.env, NODE_ENV: 'production', NEXT_DIST_DIR: DIST, COOKIE_SECURE: process.env.COOKIE_SECURE ?? 'false', TALAFI_COMMIT: commit };

if (await portOpen(PORT)) { console.error(`[start] port ${PORT} is busy. Stop the other server or run with PORT=3100.`); process.exit(1); }

if (await portOpen(54329)) console.log('[start] PostgreSQL already running on 54329');
else { kids.push(start('db', process.execPath, [path.join(root, 'scripts', 'db.mjs')], { cwd: root })); if (!(await waitPort(54329))) { console.error('[start] PostgreSQL did not start'); stopAll(); } }

if (await portOpen(8008)) console.log('[start] intelligence service already running on 8008');
else if (fs.existsSync(py)) kids.push(start('intel', py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8008', '--log-level', 'warning'], { cwd: intel }));
else console.log('[start] Python venv missing: intelligence service not started. The core works; planning uses the TypeScript fallback.');

const stamp = path.join(web, DIST, 'TALAFI_COMMIT');
const built = fs.existsSync(path.join(web, DIST, 'BUILD_ID')) && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8').trim() === commit;
let dirty = false;
try { dirty = execSync('git status --porcelain -- apps/web', { cwd: root }).toString().trim().length > 0; } catch { /* ignore */ }
if (process.argv.includes('--build') || !built || dirty) {
  console.log(`[start] building production bundle (${commit}${dirty ? ', uncommitted changes' : ''})…`);
  await run('build', path.join(web, 'node_modules', '.bin', 'next'), ['build'], { cwd: web, env });
  fs.writeFileSync(stamp, commit);
} else console.log(`[start] reusing production build for ${commit}`);

kids.push(start('web', path.join(web, 'node_modules', '.bin', 'next'), ['start', '--port', String(PORT)], { cwd: web, env }));
if (!(await waitPort(PORT))) { console.error('[start] web did not start'); stopAll(); }
console.log(`[start] production build on http://localhost:${PORT} (commit ${commit}). Health: http://localhost:${PORT}/api/health`);
console.log('[start] before the demo: `npm run demo:check` (rehearses the scenario, then leaves a clean reset).');
setInterval(() => {}, 1 << 30);
