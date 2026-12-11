import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { agentView } from '@/lib/server/agent/run';

const ROLES = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] as const;
/** Latest (or ?run=<id>) shift agent run with its steps, live signals and the tool registry. */
export const GET = route({ roles: [...ROLES] }, async ({ session, req, requestId }) => {
  const id = req.nextUrl.searchParams.get('run');
  return agentView(actorOf(session, requestId), id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined);
});
