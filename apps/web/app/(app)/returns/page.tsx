import { pageSession } from '@/lib/server/session-actor';
import { fieldReportsView } from '@/lib/server/services/field';
import { ReturnsPage } from '@/components/pages/returns';

export const metadata = { title: 'Damage and returns' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['SUPERVISOR', 'INVENTORY_CONTROLLER', 'OPS_MANAGER']);
  const reports = await fieldReportsView(actor);
  return <ReturnsPage reports={reports} canDecide={session.role === 'SUPERVISOR'} />;
}
