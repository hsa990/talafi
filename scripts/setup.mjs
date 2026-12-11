// `npm run setup`: install dependencies, create local .env, migrate, generate fixtures, train the model,
// load the saved simulation run and seed the synthetic demo tenant. Idempotent: skips finished steps.
// Flags: --skip-install  --retrain  --resimulate
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { intel, portOpen, py, root, run, start, waitPort, web } from './lib.mjs';

const flag = (f) => process.argv.includes(f);
const kids = [];
const done = (code) => { for (const k of kids) k.kill('SIGTERM'); setTimeout(() => process.exit(code), 800); };

try {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 22) throw new Error(`Node 22+ required (found ${process.versions.node})`);

  if (!flag('--skip-install')) {
    await run('npm', 'npm', ['install', '--no-audit', '--no-fund'], { cwd: root });
    await run('npm', 'npm', ['install', '--no-audit', '--no-fund'], { cwd: web });
    if (!fs.existsSync(py)) await run('py', 'python3', ['-m', 'venv', '.venv'], { cwd: intel });
    await run('py', py, ['-m', 'pip', 'install', '-q', '-r', 'requirements.lock.txt'], { cwd: intel });
  }

  // One shared random token: the web app sends it, the intelligence service checks it. Both files are owner-only.
  const envFile = path.join(web, '.env');
  const intelEnv = path.join(intel, '.env');
  if (!fs.existsSync(envFile)) {
    const tpl = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
    fs.writeFileSync(envFile, tpl.replace('replace-with-random-hex', crypto.randomBytes(24).toString('hex')), { mode: 0o600 });
    console.log('[setup] wrote apps/web/.env with a fresh local INTELLIGENCE_TOKEN');
  }
  const token = fs.readFileSync(envFile, 'utf8').match(/^INTELLIGENCE_TOKEN="?([^"\n]+)"?/m)?.[1];
  if (!token) throw new Error('INTELLIGENCE_TOKEN missing from apps/web/.env');
  const intelHas = fs.existsSync(intelEnv) && fs.readFileSync(intelEnv, 'utf8').includes(token);
  if (!intelHas) {
    fs.writeFileSync(intelEnv, `INTELLIGENCE_TOKEN="${token}"\n`, { mode: 0o600 });
    console.log('[setup] wrote services/intelligence/.env with the same token');
  }
  for (const f of [envFile, intelEnv]) fs.chmodSync(f, 0o600);

  if (!(await portOpen(54329))) { kids.push(start('db', process.execPath, [path.join(root, 'scripts', 'db.mjs')], { cwd: root })); if (!(await waitPort(54329))) throw new Error('PostgreSQL did not start'); }
  await run('prisma', 'npx', ['prisma', 'migrate', 'deploy'], { cwd: web });
  await run('prisma', 'npx', ['prisma', 'migrate', 'deploy'], { cwd: web, env: { ...process.env, DATABASE_URL: fs.readFileSync(envFile, 'utf8').match(/DATABASE_URL="([^"]+)"/)[1].replace('/talafi?', '/talafi_test?') } });
  await run('prisma', 'npx', ['prisma', 'generate'], { cwd: web });

  if (!fs.existsSync(path.join(root, 'fixtures', 'demo', 'manifest.json'))) await run('fixtures', py, ['-m', 'app.fixtures_demo'], { cwd: intel });
  if (flag('--retrain') || !fs.existsSync(path.join(intel, 'models', 'talafi-predict-v1'))) await run('train', py, ['-m', 'app.ml.train'], { cwd: intel });
  if (flag('--resimulate') || !fs.existsSync(path.join(root, 'artifacts', 'lab', 'saved-run-v1.json'))) {
    console.log('[setup] running the saved simulation experiment (several minutes)…');
    await run('lab', py, ['-m', 'app.simulator.run_saved'], { cwd: intel });
  }

  if (!(await portOpen(8008))) { kids.push(start('intel', py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8008', '--log-level', 'warning'], { cwd: intel })); await waitPort(8008, 30_000); }
  await run('seed', 'npx', ['tsx', 'scripts/seed.ts', '--reset'], { cwd: web });
  console.log('[setup] done. Start with `npm run dev`, then open http://localhost:3000/demo');
  done(0);
} catch (e) {
  console.error('[setup] failed:', e.message);
  done(1);
}
