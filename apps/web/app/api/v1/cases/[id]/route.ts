import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { caseDetail } from '@/lib/server/services/cases';
export const GET = route({ roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN'] }, async ({ session, requestId }, p) => caseDetail(actorOf(session, requestId), p.id!));
