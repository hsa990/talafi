import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { listCases } from '@/lib/server/services/cases';
export const GET = route({ roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN'] }, async ({ session, req, requestId }) => {
  const s = req.nextUrl.searchParams.get('state');
  return { cases: await listCases(actorOf(session, requestId), { state: s === 'closed' || s === 'all' ? s : 'open' }) };
});
