import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { exportInstructions } from '@/lib/server/services/cases';
/** POST because exporting marks approved instructions as EXPORTED (a state change). */
export const POST = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'], mutate: true }, async ({ session, requestId }) => {
  const r = await exportInstructions(actorOf(session, requestId));
  return new NextResponse(r.csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="talafi-correction-instructions-${session.now.toISOString().slice(0, 10)}.csv"`, 'x-instruction-count': String(r.count) } });
});
