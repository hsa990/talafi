import { pageSession } from '@/lib/server/session-actor';
import { predictView } from '@/lib/server/services/predict';
import { PredictPage } from '@/components/pages/predict';
export const metadata = { title: 'Risk ranking' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR']);
  return <PredictPage data={await predictView(actor)} canRefresh={session.role !== 'SUPERVISOR'} />;
}
