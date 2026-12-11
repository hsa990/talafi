import { pageSession } from '@/lib/server/session-actor';
import { agentView } from '@/lib/server/agent/run';
import { AgentPage } from '@/components/pages/agent';

export const metadata = { title: 'Shift agent' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR']);
  const { run } = await searchParams;
  return <AgentPage data={await agentView(actor, run && /^[0-9a-f-]{36}$/i.test(run) ? run : undefined)} role={session.role} />;
}
