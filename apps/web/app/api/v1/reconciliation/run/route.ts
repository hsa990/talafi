import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { runReconciliation } from '@/lib/server/services/recon';
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true }, async ({ session, requestId }) => runReconciliation(actorOf(session, requestId)));
