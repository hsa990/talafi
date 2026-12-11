import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { transitionCase } from '@/lib/server/services/cases';
const STATES = ['OPEN', 'TRIAGED', 'VERIFICATION_ASSIGNED', 'EVIDENCE_RECEIVED', 'INVESTIGATION', 'CORRECTION_PROPOSED', 'AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'ACK_RECEIVED', 'REVERIFIED', 'RESOLVED', 'PARTIALLY_RESOLVED', 'BLOCKED_CLIENT_DECISION', 'CANCELLED'] as const;
const Body = z.object({ to: z.enum(STATES), version: z.number().int().min(0), reason: z.string().trim().max(500).nullable().optional() });
/** Role, segregation and evidence guards are enforced in the service; the client only names the target state. */
export const POST = route({ roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'TENANT_ADMIN'], mutate: true }, async ({ session, req, requestId }, p) => {
  const b = await jsonBody(req, Body);
  return transitionCase(actorOf(session, requestId), p.id!, b.to, b.version, b.reason ?? null);
});
