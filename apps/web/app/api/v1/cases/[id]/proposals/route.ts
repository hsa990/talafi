import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { proposeCorrection } from '@/lib/server/services/cases';
const Body = z.object({ source: z.enum(['ERP', 'WMS']), locationCode: z.string().trim().max(40).nullable().optional(), deltaQty: z.number().int().min(-100000).max(100000).refine((v) => v !== 0, 'NONZERO'), reason: z.string().trim().min(5).max(500), version: z.number().int().min(0) });
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => proposeCorrection(actorOf(session, requestId), p.id!, await jsonBody(req, Body)));
