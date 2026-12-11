import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { decideFieldReport } from '@/lib/server/services/field';
const Body = z.object({ decision: z.enum(['RELEASED_SELLABLE', 'QUARANTINED', 'RETURN_TO_VENDOR', 'WRITE_OFF_PROPOSED']), note: z.string().trim().max(300) });
export const POST = route({ roles: ['SUPERVISOR'], mutate: true }, async ({ session, req, requestId }, p) => {
  const b = await jsonBody(req, Body);
  return decideFieldReport(actorOf(session, requestId), p.id!, b.decision, b.note);
});
