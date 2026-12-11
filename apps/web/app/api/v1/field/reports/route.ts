import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { db } from '@/lib/server/db';
import { invalid } from '@/lib/server/errors';
import { createFieldReport } from '@/lib/server/services/field';
const Body = z.object({ kind: z.enum(['RETURN', 'DAMAGE']), skuCode: z.string().trim().min(1).max(40), locationCode: z.string().trim().min(1).max(40), quantity: z.number().int().positive().max(100000), reason: z.string().trim().min(3).max(300), safeToHandle: z.boolean(), idempotencyKey: z.string().trim().min(8).max(80) });
export const POST = route({ roles: ['FLOOR_OPERATOR', 'SUPERVISOR'], mutate: true }, async ({ session, req, requestId }) => {
  const b = await jsonBody(req, Body);
  const [sku, loc] = await Promise.all([
    db.sku.findFirst({ where: { tenantId: session.tenantId, code: b.skuCode.toUpperCase() } }),
    db.location.findFirst({ where: { tenantId: session.tenantId, code: b.locationCode.toUpperCase() } }),
  ]);
  if (!sku || !loc) throw invalid('Unknown SKU or location', { ...(sku ? {} : { skuCode: 'UNKNOWN_SKU' }), ...(loc ? {} : { locationCode: 'UNKNOWN_LOCATION' }) });
  return createFieldReport(actorOf(session, requestId), { kind: b.kind, skuId: sku.id, locationId: loc.id, quantity: b.quantity, reason: b.reason, safeToHandle: b.safeToHandle, idempotencyKey: b.idempotencyKey });
});
