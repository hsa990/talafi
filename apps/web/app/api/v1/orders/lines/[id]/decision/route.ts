import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { decideOrderLine } from '@/lib/server/services/cases';

const Body = z.object({ decision: z.enum(['SHIP_PARTIAL', 'HOLD', 'REALLOCATE', 'CLIENT_DECISION_REQUIRED', 'CANCEL_REQUESTED']), reason: z.string().trim().min(5).max(300), locationCode: z.string().trim().max(40).optional(), qty: z.number().int().positive().max(100000).optional() });
export const POST = route({ roles: ['SUPERVISOR', 'OPS_MANAGER'], mutate: true }, async ({ session, req, requestId }, p) => decideOrderLine(actorOf(session, requestId), p.id!, await jsonBody(req, Body)));
