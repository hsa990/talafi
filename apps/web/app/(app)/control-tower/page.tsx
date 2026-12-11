import { pageSession } from '@/lib/server/session-actor';
import { controlTower } from '@/lib/server/services/dashboard';
import { ControlTowerView } from '@/components/pages/control-tower';

export const metadata = { title: 'Control tower' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'TENANT_ADMIN']);
  const data = await controlTower(actor);
  return <ControlTowerView data={data} role={session.role} />;
}
