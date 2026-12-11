import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { AppError } from '@/lib/server/errors';
import { IntelligenceUnavailable } from '@/lib/server/intelligence';
import { refreshPredictions } from '@/lib/server/services/predict';
export const POST = route({ roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER'], mutate: true, rate: [6, 60] }, async ({ session, requestId }) => {
  try {
    return await refreshPredictions(actorOf(session, requestId));
  } catch (e) {
    if (e instanceof IntelligenceUnavailable) throw new AppError('INTELLIGENCE_UNAVAILABLE', 'The prediction service is not reachable. Rules-based planning still works.', 503);
    throw e;
  }
});
