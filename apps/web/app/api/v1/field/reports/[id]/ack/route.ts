import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { acknowledgeFieldReport } from '@/lib/server/services/field';
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true }, async ({ session, requestId }, p) => acknowledgeFieldReport(actorOf(session, requestId), p.id!));
