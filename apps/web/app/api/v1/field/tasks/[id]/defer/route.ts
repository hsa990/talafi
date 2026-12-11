import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { deferUnsafe } from '@/lib/server/services/field';
const Body = z.object({ reason: z.string().trim().min(3).max(300) });
export const POST = route({ roles: ['FLOOR_OPERATOR', 'SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => deferUnsafe(actorOf(session, requestId), p.id!, (await jsonBody(req, Body)).reason));
