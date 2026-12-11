import { pageSession } from '@/lib/server/session-actor';
import { listCases } from '@/lib/server/services/cases';
import { CaseList } from '@/components/pages/cases';

export const metadata = { title: 'Exceptions' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN']);
  const sp = await searchParams;
  const state = sp.state === 'closed' || sp.state === 'all' ? sp.state : 'open';
  return <CaseList cases={await listCases(actor, { state })} state={state} role={session.role} />;
}
