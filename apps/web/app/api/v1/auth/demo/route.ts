import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/lib/server/db';
import { assertSameOrigin, errorResponse, jsonBody } from '@/lib/server/api';
import { createSession, destroySession } from '@/lib/server/auth';
import { AppError } from '@/lib/server/errors';
import { homeFor } from '@/lib/server/session-actor';

const Body = z.object({ role: z.enum(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'FLOOR_OPERATOR', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN']), userKey: z.string().max(40).optional() });

/** Demo sign-in: only when DEMO_MODE=true, only into the isolated synthetic tenant, server-side session. */
export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  try {
    if (process.env.DEMO_MODE !== 'true') throw new AppError('DEMO_DISABLED', 'Demo sign-in is disabled', 404);
    assertSameOrigin(req);
    const b = await jsonBody(req, Body);
    const tenant = await db.tenant.findFirst({ where: { isDemo: true }, orderBy: { createdAt: 'desc' } });
    if (!tenant) throw new AppError('DEMO_NOT_SEEDED', 'Run npm run demo:reset first', 503);
    const ms = await db.membership.findMany({ where: { tenantId: tenant.id, role: b.role, user: { isDemo: true } }, include: { user: true }, orderBy: { user: { email: 'asc' } } });
    const m = (b.userKey && ms.find((x) => x.user.email.startsWith(b.userKey + '@'))) || ms[0];
    if (!m) throw new AppError('NOT_FOUND', 'No demo user for that role', 404);
    await destroySession();
    await createSession(m.userId, m.id, true);
    await db.auditEvent.create({ data: { tenantId: tenant.id, actorId: m.userId, actorRole: m.role, entity: 'Session', entityId: m.userId, action: 'DEMO_SIGNED_IN', correlationId: requestId } });
    return NextResponse.json({ ok: true, home: homeFor(m.role) });
  } catch (e) {
    return errorResponse(e, requestId);
  }
}
