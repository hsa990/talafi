import { pageSession } from '@/lib/server/session-actor';
import { labView } from '@/lib/server/services/lab';
import { LabPage } from '@/components/pages/lab';
export const metadata = { title: 'Policy lab' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER']);
  return <LabPage data={await labView(actor)} />;
}
