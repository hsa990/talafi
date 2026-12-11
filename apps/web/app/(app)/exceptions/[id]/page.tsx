import { notFound } from 'next/navigation';
import { pageSession } from '@/lib/server/session-actor';
import { caseDetail } from '@/lib/server/services/cases';
import { AppError } from '@/lib/server/errors';
import { CaseDetailView } from '@/components/pages/case-detail';

export const metadata = { title: 'Exception' };
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { actor, session } = await pageSession(['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN']);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await caseDetail(actor, id).catch((e: unknown) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  return <CaseDetailView data={JSON.parse(JSON.stringify(d))} role={session.role} userId={session.userId} isDemo={session.isDemo} />;
}
