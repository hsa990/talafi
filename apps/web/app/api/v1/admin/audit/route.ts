import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { invalid } from '@/lib/server/errors';
import { auditLog, zAuditQuery } from '@/lib/server/services/admin';
export const GET = route({ roles: ['TENANT_ADMIN', 'OPS_MANAGER'] }, async ({ session, req, requestId }) => {
  const p = zAuditQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!p.success) throw invalid('Invalid filter');
  return auditLog(actorOf(session, requestId), p.data);
});
