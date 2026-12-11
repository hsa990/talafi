import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { rejectPlan } from '@/lib/server/services/planner';
const Body = z.object({ reason: z.string().trim().min(5).max(300) });
export const POST = route({ roles: ['SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => rejectPlan(actorOf(session, requestId), p.id!, (await jsonBody(req, Body)).reason));
