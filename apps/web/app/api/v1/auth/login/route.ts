import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/lib/server/db';
import { assertSameOrigin, errorResponse, jsonBody, trustProxy } from '@/lib/server/api';
import { checkLoginRate, createSession, destroySession, recordFailedLogin, timingDummyHash, verifyPassword } from '@/lib/server/auth';
import { AppError } from '@/lib/server/errors';
import { homeFor } from '@/lib/server/session-actor';

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  try {
    assertSameOrigin(req);
    const b = await jsonBody(req, Body);
    const ip = (trustProxy() && req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64)) || 'direct';
    const key = `${b.email}|${ip}`;
    await checkLoginRate(b.email, ip);
    const user = await db.user.findUnique({ where: { email: b.email }, include: { memberships: true } });
    const ok = user ? await verifyPassword(user.passwordHash, b.password) : await verifyPassword(await timingDummyHash(), b.password);
    if (!user || !ok || !user.memberships.length) {
      await recordFailedLogin(key);
      throw new AppError('INVALID_CREDENTIALS', 'Email or password is incorrect', 401);
    }
    const m = user.memberships[0]!;
    await destroySession();
    await createSession(user.id, m.id, user.isDemo);
    await db.auditEvent.create({ data: { tenantId: m.tenantId, actorId: user.id, actorRole: m.role, entity: 'Session', entityId: user.id, action: 'SIGNED_IN', correlationId: requestId } });
    return NextResponse.json({ ok: true, home: homeFor(m.role) });
  } catch (e) {
    return errorResponse(e, requestId);
  }
}
