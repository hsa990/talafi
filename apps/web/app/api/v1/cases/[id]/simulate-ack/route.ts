import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { forbidden } from '@/lib/server/errors';
import { simulateSourceAck } from '@/lib/server/services/cases';
/** SIMULATED source adapter. Synthetic demo tenant only (also enforced in the service). */
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true }, async ({ session, requestId }, p) => {
  if (!session.isDemo) throw forbidden('The simulated source adapter exists only in the synthetic demo');
  return simulateSourceAck(actorOf(session, requestId), p.id!);
});
