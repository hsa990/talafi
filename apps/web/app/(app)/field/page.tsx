import { pageSession } from '@/lib/server/session-actor';
import { myTasks, fieldReportsView } from '@/lib/server/services/field';
import { FieldPage } from '@/components/pages/field';

export const metadata = { title: 'Floor tasks' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const { actor, session } = await pageSession(['FLOOR_OPERATOR', 'SUPERVISOR']);
  const [tasks, reports] = await Promise.all([myTasks(actor), session.role === 'SUPERVISOR' ? fieldReportsView(actor) : Promise.resolve(null)]);
  return <FieldPage tasks={tasks} reports={reports} role={session.role} shiftStart={session.now.toISOString()} />;
}
