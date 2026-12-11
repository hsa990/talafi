import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { errorResponse } from '@/lib/server/api';
import { AppError } from '@/lib/server/errors';
import { seedDemo } from '@/lib/server/demo-seed';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

let running = false;

/**
 * Reset the synthetic demo tenant on a hosted demo (Netlify), where no shell can run `npm run demo:reset`.
 * Off unless DEMO_MODE=true and DEMO_RESET_TOKEN (32+ chars) is set; the caller must send it as a bearer
 * token. Not reachable with a session, so no user role (admin included) can trigger it. Deletes and
 * recreates only the demo tenant. Used by the scheduled function and by DEPLOYMENT.md's reset command.
 */
export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  try {
    const want = process.env.DEMO_RESET_TOKEN ?? '';
    if (process.env.DEMO_MODE !== 'true' || want.length < 32) throw new AppError('NOT_FOUND', 'Not found', 404);
    const got = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
    const a = Buffer.from(got), b = Buffer.from(want);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new AppError('UNAUTHENTICATED', 'Not authorised', 401);
    if (running) throw new AppError('RESET_BUSY', 'A demo reset is already running', 409);
    running = true;
    const t0 = Date.now();
    const lines: string[] = [];
    try {
      await seedDemo({ reset: true, log: (s) => lines.push(s) });
    } finally {
      running = false;
    }
    console.log(JSON.stringify({ level: 'info', msg: 'demo_reset', requestId, ms: Date.now() - t0 }));
    return NextResponse.json({ ok: true, ms: Date.now() - t0, log: lines }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return errorResponse(e, requestId);
  }
}
