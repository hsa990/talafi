import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { runShiftAgent } from '@/lib/server/agent/run';

const ROLES = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] as const;
/** Runs the shift agent as the signed-in user. It can propose a plan; it never approves one. */
export const POST = route({ roles: [...ROLES], mutate: true, rate: [10, 60] }, async ({ session, requestId }) => runShiftAgent(actorOf(session, requestId)));
