import { pageSession } from '@/lib/server/session-actor';
import { insights } from '@/lib/server/services/insights';
import { InsightsPage } from '@/components/pages/insights';
export const metadata = { title: 'Reports' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER']);
  return <InsightsPage data={await insights(actor)} role={session.role} />;
}
