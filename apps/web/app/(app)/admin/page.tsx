import { pageSession } from '@/lib/server/session-actor';
import { adminView, auditLog } from '@/lib/server/services/admin';
import { AdminPage } from '@/components/pages/admin';
export const metadata = { title: 'Administration' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor } = await pageSession(['TENANT_ADMIN', 'OPS_MANAGER']);
  const [view, log] = await Promise.all([adminView(actor), auditLog(actor, { limit: 25 })]);
  return <AdminPage data={view} initialLog={JSON.parse(JSON.stringify(log))} />;
}
