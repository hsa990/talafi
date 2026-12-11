import { NextResponse } from 'next/server';
import { db } from '@/lib/server/db';
import { intelligenceStatus } from '@/lib/server/intelligence';

export const dynamic = 'force-dynamic';

/**
 * Liveness and readiness for operators and the pre-demo check. Unauthenticated, so it reports states only:
 * no counts, names, tokens or connection strings.
 *   ok        database reachable, demo tenant present when DEMO_MODE=true, intelligence service ready
 *   degraded  core works (database fine) but the intelligence service is down or not ready: planning uses the TypeScript fallback
 *   down      database unreachable (HTTP 503)
 */
export async function GET() {
  const t0 = Date.now();
  let database: 'ok' | 'unreachable' = 'ok';
  let demoTenant: 'present' | 'missing' | 'not_applicable' = 'not_applicable';
  try {
    await db.$queryRaw`SELECT 1`;
    if (process.env.DEMO_MODE === 'true') demoTenant = (await db.tenant.count({ where: { isDemo: true } })) > 0 ? 'present' : 'missing';
  } catch {
    database = 'unreachable';
  }
  const intel = database === 'ok' ? await intelligenceStatus() : { status: 'unavailable' as const };
  const status = database !== 'ok' ? 'down' : intel.status === 'ready' && demoTenant !== 'missing' ? 'ok' : 'degraded';
  return NextResponse.json(
    {
      status,
      database,
      demoTenant,
      intelligence: intel.status,
      planner: intel.status === 'ready' ? 'cpsat' : 'typescript_fallback',
      demoMode: process.env.DEMO_MODE === 'true',
      commit: process.env.TALAFI_COMMIT ?? null,
      checkedInMs: Date.now() - t0,
    },
    { status: status === 'down' ? 503 : 200, headers: { 'cache-control': 'no-store' } },
  );
}
