import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { submitCount } from '@/lib/server/services/field';
const Body = z.object({ observedQty: z.number().int().min(0).max(1_000_000), uom: z.string().trim().min(1).max(10), idempotencyKey: z.string().trim().min(8).max(80), checks: z.array(z.string().max(40)).max(10), version: z.number().int().min(0) });
/** Blind count submission. The response never contains the recorded quantity or the variance. */
export const POST = route({ roles: ['FLOOR_OPERATOR'], mutate: true }, async ({ session, req, requestId }, p) => {
  const r = await submitCount(actorOf(session, requestId), p.id!, await jsonBody(req, Body));
  return { status: r.status, countId: r.countId, replayed: r.replayed };
});
