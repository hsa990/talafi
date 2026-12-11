// Netlify build (run by `netlify deploy --build`, see netlify.toml).
// Netlify Database gives the build a read-only role: schema changes are applied by Netlify itself at
// deploy time from prisma/migrations (netlify.toml [database.migrations]), and the demo tenant is
// seeded at runtime by POST /api/v1/demo/reset (token-protected; also run every 3 hours by
// netlify/functions/demo-reset.mts). This step only generates the Prisma client (with the Lambda
// engine) and builds Next.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.NETLIFY_DB_URL) {
  console.error('[netlify-build] NETLIFY_DB_URL is missing: Netlify Database did not provision (is @netlify/database in package.json?).');
  process.exit(1);
}
const env = { ...process.env };
const run = (cmd, args, extra = {}) => execFileSync(cmd, args, { cwd: web, stdio: 'inherit', env: { ...env, ...extra } });

// Building on a Mac for Lambda: the argon2 binding must be the linux-x64 one (Prisma's engine comes
// from binaryTargets). Installed without touching package.json or the lockfile.
if (process.platform !== 'linux' && !fs.existsSync(path.join(web, 'node_modules/@node-rs/argon2-linux-x64-gnu'))) {
  const v = JSON.parse(fs.readFileSync(path.join(web, 'node_modules/@node-rs/argon2/package.json'), 'utf8')).version;
  run('npm', ['install', '--no-save', '--force', '--ignore-scripts', `@node-rs/argon2-linux-x64-gnu@${v}`]);
}

run('npx', ['prisma', 'generate']);

// `next build` copies .env files into the server bundle. The local .env holds this laptop's database URL
// and intelligence token, so it is moved aside for the build and always put back.
const envFiles = ['.env', '.env.local', '.env.production', '.env.production.local'].filter((f) => fs.existsSync(path.join(web, f)));
for (const f of envFiles) fs.renameSync(path.join(web, f), path.join(web, `${f}.netlify-build-aside`));
try {
  run('npx', ['next', 'build']);
} finally {
  for (const f of envFiles) fs.renameSync(path.join(web, `${f}.netlify-build-aside`), path.join(web, f));
}

