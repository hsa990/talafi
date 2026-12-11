// `npm run dev`: PostgreSQL (54329), intelligence service (8008) and web (3000). Reuses any that are already running.
// The web app works with the intelligence service down (deterministic core); it just shows "unavailable" for ML parts.
import fs from 'node:fs';
import path from 'node:path';
import { intel, portOpen, py, root, start, waitPort, web } from './lib.mjs';

const kids = [];
const stopAll = () => { for (const k of kids) k.kill('SIGTERM'); setTimeout(() => process.exit(0), 1500); };
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

if (!fs.existsSync(path.join(web, '.env'))) { console.error('apps/web/.env missing. Run `npm run setup` first.'); process.exit(1); }

if (await portOpen(54329)) console.log('[dev] PostgreSQL already running on 54329');
else { kids.push(start('db', process.execPath, [path.join(root, 'scripts', 'db.mjs')], { cwd: root })); if (!(await waitPort(54329))) { console.error('[dev] PostgreSQL did not start'); stopAll(); } }

if (await portOpen(8008)) console.log('[dev] intelligence service already running on 8008');
else if (fs.existsSync(py)) kids.push(start('intel', py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8008', '--log-level', 'warning'], { cwd: intel }));
else console.log('[dev] Python venv missing: intelligence service not started (core works without it).');

if (await portOpen(3000)) console.log('[dev] web already running on http://localhost:3000');
else kids.push(start('web', path.join(web, 'node_modules', '.bin', 'next'), ['dev', '--port', '3000'], { cwd: web }));

console.log('[dev] open http://localhost:3000 — run `npm run demo:reset` before a demo (the demo clock advances in real time).');
setInterval(() => {}, 1 << 30);
