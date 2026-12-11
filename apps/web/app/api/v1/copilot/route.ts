import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { askCopilot, claudeConfigured } from '@/lib/server/copilot';

export const dynamic = 'force-dynamic';
const ROLES = ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR'] as const;
const Body = z.object({ question: z.string().trim().min(1).max(500), locale: z.enum(['en', 'ar']).default('en'), mode: z.enum(['auto', 'evidence']).default('auto') });

/** Read-only copilot. POST because the question can be long; nothing is written. */
export const GET = route({ roles: [...ROLES] }, async () => ({ claude: claudeConfigured() }));
export const POST = route({ roles: [...ROLES], mutate: true, rate: [20, 60] }, async ({ session, req, requestId }) => {
  const b = await jsonBody(req, Body);
  return askCopilot(actorOf(session, requestId), b.question, b.locale, b.mode);
});
