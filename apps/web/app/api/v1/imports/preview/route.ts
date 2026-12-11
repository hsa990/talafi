import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { analyseImport, MAX_IMPORT_BYTES } from '@/lib/server/services/imports';
import { zImport } from '@/lib/server/schemas';

export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], mutate: true, rate: [30, 60] }, async ({ session, req, requestId }) => {
  const b = await jsonBody(req, zImport, MAX_IMPORT_BYTES + 4096);
  const { preview } = await analyseImport(actorOf(session, requestId), b.kind, b.fileName, b.text);
  return { ...preview, errors: preview.errors.slice(0, 50) };
});
