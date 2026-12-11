import { pageSession } from '@/lib/server/session-actor';
import { ordersView } from '@/lib/server/services/orders';
import { OrdersViewUi } from '@/components/pages/orders';

export const metadata = { title: 'Order exposure' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ line?: string; filter?: string }> }) {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER']);
  const data = await ordersView(actor);
  const sp = await searchParams;
  return <OrdersViewUi data={data} role={session.role} initialLine={sp.line ?? null} initialFilter={sp.filter ?? 'risk'} now={session.now.toISOString()} />;
}
