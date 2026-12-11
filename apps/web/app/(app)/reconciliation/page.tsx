import { pageSession } from '@/lib/server/session-actor';
import { reconReport, recentBatches } from '@/lib/server/services/report';
import { latestBatches } from '@/lib/server/services/recon';
import { ReconciliationView } from '@/components/pages/reconciliation';

export const metadata = { title: 'Reconciliation' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR']);
  const [report, batches, pair] = await Promise.all([reconReport(actor), recentBatches(actor.tenantId), latestBatches(actor.tenantId)]);
  const q = (await searchParams).q ?? '';
  return <ReconciliationView report={report} batches={batches} canImport={session.role !== 'OPS_MANAGER'} isDemo={session.isDemo} initialQuery={q} waiting={pair.waiting} />;
}
