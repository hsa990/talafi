import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { insights } from '@/lib/server/services/insights';
import { toCsv } from '@/lib/domain/csv';
/** Integer halalas -> SAR string without floating point. */
const sar = (h: bigint) => `${h < 0n ? '-' : ''}${(h < 0n ? -h : h) / 100n}.${((h < 0n ? -h : h) % 100n).toString().padStart(2, '0')}`;
export const GET = route({ roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR'] }, async ({ session }) => {
  const d = await insights(actorOf(session));
  const csv = toCsv(['month', 'root_cause', 'cause_status', 'oversold_lines', 'adjustment_count', 'adjustment_gross_sar'], d.monthly.map((m) => [m.month, m.rootCause, m.causeStatus, m.oversoldLines, m.adjustmentCount, m.adjustmentGrossHalalas === null ? 'UNKNOWN' : sar(BigInt(m.adjustmentGrossHalalas))]));
  return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="talafi-monthly-metrics.csv"' } });
});
