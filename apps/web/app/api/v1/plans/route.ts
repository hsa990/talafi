import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { createPlan, planView } from '@/lib/server/services/planner';

const Body = z.object({ policy: z.enum(['DETERMINISTIC', 'ML_ENHANCED', 'LARGEST_GAP']), budgetMins: z.number().int().min(4).max(960).optional(), zone: z.string().trim().max(20).nullable().optional() });
const ROLES = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] as const;
export const GET = route({ roles: [...ROLES] }, async ({ session, requestId }) => planView(actorOf(session, requestId)));
export const POST = route({ roles: [...ROLES], mutate: true, rate: [10, 60] }, async ({ session, req, requestId }) => {
  const p = await createPlan(actorOf(session, requestId), await jsonBody(req, Body));
  return { id: p.id, status: p.status };
});
