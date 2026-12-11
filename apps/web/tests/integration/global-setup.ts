/** Integration tests run against the isolated talafi_test database with the intelligence service
 *  deliberately unreachable, proving the core workflow does not depend on Python or an LLM. */
import { execSync } from 'node:child_process';
export const TEST_DB = 'postgresql://talafi:talafi_local_dev@127.0.0.1:54329/talafi_test?schema=public';
export default function setup() {
  const env = { ...process.env, DATABASE_URL: TEST_DB, INTELLIGENCE_URL: 'http://127.0.0.1:9' };
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx tsx scripts/seed.ts --reset', { env, stdio: 'pipe' });
}
