// Cold snapshot of the local PostgreSQL data directory (.data/pg), and restore.
//   npm run db:backup             -> backups/pg-<timestamp>.tar.gz
//   npm run db:restore -- <file>  -> replaces .data/pg (the current one is kept as .data/pg.before-restore-<ts>)
// PostgreSQL must be stopped first (Ctrl+C the `npm run dev` / `npm start` terminal). A running server is refused,
// because copying live files does not give a consistent backup. No pg_dump ships with embedded-postgres.
// All demo data is synthetic and rebuilt exactly by `npm run demo:reset`, so this matters only for data you add yourself.
import fs from 'node:fs';
import path from 'node:path';
import { portOpen, root, run } from './lib.mjs';

const data = path.join(root, '.data', 'pg');
const dir = path.join(root, 'backups');
const ts = new Date().toISOString().replace(/[:.]/g, '-');

if (await portOpen(54329)) {
  console.error('PostgreSQL is running on 54329. Stop it first (Ctrl+C the dev/start terminal), then run this again.');
  process.exit(1);
}
const restore = process.argv.includes('--restore');
if (!restore) {
  if (!fs.existsSync(data)) { console.error('No .data/pg to back up. Run `npm run setup` first.'); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `pg-${ts}.tar.gz`);
  await run('backup', 'tar', ['-czf', out, '-C', path.join(root, '.data'), 'pg']);
  console.log(`backup written: ${path.relative(root, out)} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
} else {
  const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!file || !fs.existsSync(file)) { console.error('Usage: npm run db:restore -- backups/pg-<timestamp>.tar.gz'); process.exit(1); }
  if (fs.existsSync(data)) fs.renameSync(data, `${data}.before-restore-${ts}`);
  await run('restore', 'tar', ['-xzf', path.resolve(file), '-C', path.join(root, '.data')]);
  console.log(`restored ${file} into .data/pg. The previous data directory is .data/pg.before-restore-${ts}. Start with \`npm run dev\` or \`npm start\`.`);
}
