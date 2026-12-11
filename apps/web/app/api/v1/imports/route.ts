import { route, jsonBody } from '@/lib/server/api';
import { zImport } from '@/lib/server/schemas';
import { actorOf } from '@/lib/server/session-actor';
import { commitImport, MAX_IMPORT_BYTES } from '@/lib/server/services/imports';
import { recentBatches } from '@/lib/server/services/report';

const ROLES = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] as const;

export const GET = route({ roles: [...ROLES] }, async ({ session }) => ({ batches: await recentBatches(session.tenantId) }));
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true, rate: [20, 60] }, async ({ session, req, requestId }) => {
  const b = await jsonBody(req, zImport, MAX_IMPORT_BYTES + 4096);
  const r = await commitImport(actorOf(session, requestId), b.kind, b.fileName, b.text);
  return { batchId: r.batchId, status: r.status, preview: { ...r.preview, errors: r.preview.errors.slice(0, 50) } };
});
