import { pageSession } from '@/lib/server/session-actor';
import { planView } from '@/lib/server/services/planner';
import { PlanPage } from '@/components/pages/plan';

export const metadata = { title: 'Verification plan' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR']);
  return <PlanPage data={await planView(actor)} role={session.role} />;
}
