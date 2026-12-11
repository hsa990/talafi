import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { zUuid } from '@/lib/server/schemas';
import { notFound } from '@/lib/server/errors';
import { updateSiteRules, zSiteRules } from '@/lib/server/services/admin';
export const PATCH = route({ roles: ['TENANT_ADMIN'], mutate: true }, async ({ session, req, requestId }, p) => {
  const id = zUuid.safeParse(p.id);
  if (!id.success) throw notFound('Site');
  return updateSiteRules(actorOf(session, requestId), id.data, await jsonBody(req, zSiteRules));
});
