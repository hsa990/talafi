import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { startTask } from '@/lib/server/services/field';
const Body = z.object({ version: z.number().int().min(0) });
export const POST = route({ roles: ['FLOOR_OPERATOR', 'SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => startTask(actorOf(session, requestId), p.id!, (await jsonBody(req, Body)).version));
