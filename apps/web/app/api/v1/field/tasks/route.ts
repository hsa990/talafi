import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { myTasks } from '@/lib/server/services/field';
/** Operator task list. Contains no recorded/expected quantities by construction (see myTasks). */
export const GET = route({ roles: ['FLOOR_OPERATOR', 'SUPERVISOR'] }, async ({ session, requestId }) => ({ tasks: await myTasks(actorOf(session, requestId)) }));
