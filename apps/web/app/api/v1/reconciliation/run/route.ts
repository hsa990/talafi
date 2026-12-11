import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { runReconciliation } from '@/lib/server/services/recon';
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true, rate: [10, 60] }, async ({ session, requestId }) => runReconciliation(actorOf(session, requestId)));
