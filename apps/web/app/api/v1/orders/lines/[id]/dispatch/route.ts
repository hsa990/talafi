import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { recordDispatch } from '@/lib/server/services/cases';

const Body = z.object({ shippedQty: z.number().int().min(0).max(100000), note: z.string().trim().max(300).optional() });
export const POST = route({ roles: ['SUPERVISOR', 'OPS_MANAGER'], mutate: true }, async ({ session, req, requestId }, p) => recordDispatch(actorOf(session, requestId), p.id!, await jsonBody(req, Body)));
