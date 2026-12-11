import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { AppError } from '@/lib/server/errors';
import { IntelligenceUnavailable } from '@/lib/server/intelligence';
import { labView, runLive, zLiveRequest } from '@/lib/server/services/lab';
const ROLES = ['OPS_MANAGER', 'INVENTORY_CONTROLLER'] as const;
export const GET = route({ roles: [...ROLES] }, async ({ session, requestId }) => labView(actorOf(session, requestId)));
export const POST = route({ roles: [...ROLES], mutate: true, rate: [6, 60] }, async ({ session, req, requestId }) => {
  const body = await jsonBody(req, zLiveRequest);
  try {
    const r = await runLive(actorOf(session, requestId), body);
    return { id: r.id, status: r.status };
  } catch (e) {
    if (e instanceof IntelligenceUnavailable) throw new AppError('INTELLIGENCE_UNAVAILABLE', 'The simulation service is not reachable. Saved results remain available.', 503);
    if (e instanceof Error && e.message === 'ANOTHER_RUN_IN_PROGRESS') throw new AppError('ANOTHER_RUN_IN_PROGRESS', 'Another live run is still in progress.', 409);
    throw e;
  }
});
