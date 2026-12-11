/**
 * Seed / reset the isolated synthetic demo tenant. Only rows of the demo tenant are deleted.
 * Data enters through the real import + reconciliation services (same code paths as the UI).
 *   npm run seed          create demo tenant if missing
 *   npm run demo:reset    delete and recreate the demo tenant only
 * The work is in lib/server/demo-seed.ts; this wrapper writes the local credentials file.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), '..', '..');

async function main() {
  const { seedDemo } = await import('../lib/server/demo-seed');
  const r = await seedDemo({ reset: process.argv.includes('--reset') });
  if (!r.created) return;
  const credPath = path.join(ROOT, '.data', 'demo-credentials.txt');
  fs.mkdirSync(path.dirname(credPath), { recursive: true });
  fs.writeFileSync(credPath, `Synthetic demo users (local only, regenerated on every reset)\npassword: ${r.password}\n${r.people!.map((p) => `${p[0]}@demo.talafi.local  ${p[1]}`).join('\n')}\n`, { mode: 0o600 });
  console.log('[seed] credentials written to .data/demo-credentials.txt (gitignored).');
}

main()
  .then(async () => (await import('../lib/server/db')).db.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
