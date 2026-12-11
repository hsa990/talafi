import { pageSession } from '@/lib/server/session-actor';
import { claudeConfigured } from '@/lib/server/copilot';
import { CopilotPage } from '@/components/pages/copilot';

export const metadata = { title: 'Copilot' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR']);
  return <CopilotPage claude={claudeConfigured()} />;
}
