import 'server-only';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import type { Role } from '@prisma/client';
import { getSession, type SessionCtx } from './auth';
import type { Actor } from './actor';

export const actorOf = (s: SessionCtx, correlationId: string = randomUUID()): Actor => ({
  tenantId: s.tenantId,
  userId: s.userId,
  role: s.role,
  siteId: s.siteId,
  clientId: s.role === 'CLIENT_VIEWER' ? s.clientId : null,
  now: s.now,
  correlationId,
});

/** For server components: redirects to login when signed out and home when the role lacks access. */
export async function pageSession(roles?: Role[]) {
  const s = await getSession();
  if (!s) redirect('/login');
  if (roles && !roles.includes(s.role)) redirect('/');
  return { session: s, actor: actorOf(s) };
}

export const homeFor = (r: Role) => (r === 'FLOOR_OPERATOR' ? '/field' : r === 'CLIENT_VIEWER' ? '/orders' : r === 'TENANT_ADMIN' ? '/admin' : '/control-tower');
