import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { approvePlan } from '@/lib/server/services/planner';
const Body = z.object({ reason: z.string().trim().max(300).nullable().optional() });
export const POST = route({ roles: ['SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => approvePlan(actorOf(session, requestId), p.id!, (await jsonBody(req, Body)).reason ?? null));
