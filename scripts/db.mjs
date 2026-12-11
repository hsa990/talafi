// Project-local PostgreSQL 17 via the embedded-postgres npm package (no Docker / global install needed).
// Data dir: .data/pg  Port: 54329. Credentials are local-only dev defaults (see .env.example).
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.data', 'pg');
const port = Number(process.env.TALAFI_PG_PORT ?? 54329);
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'talafi',
  password: process.env.TALAFI_PG_PASSWORD ?? 'talafi_local_dev',
  port,
  persistent: true,
  onLog: () => {},
});

const fresh = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
if (fresh) await pg.initialise();
await pg.start();
if (fresh) {
  await pg.createDatabase('talafi');
  await pg.createDatabase('talafi_test');
}
console.log(`[db] PostgreSQL ready on 127.0.0.1:${port} (data: .data/pg)`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
