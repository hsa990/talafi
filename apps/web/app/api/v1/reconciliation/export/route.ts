import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { actorOf } from '@/lib/server/session-actor';
import { reconReport } from '@/lib/server/services/report';
import { notFound } from '@/lib/server/errors';
import { toCsv } from '@/lib/domain/csv';

export const GET = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] }, async ({ session }) => {
  const r = await reconReport(actorOf(session), undefined);
  if (!r) throw notFound('Reconciliation run');
  const n = (v: number | null) => (v === null ? 'UNKNOWN' : v);
  const csv =
    `# TALAFI reconciliation report; run ${r.run.id}; source cutoff ${r.run.cutoffAt}; generated ${session.now.toISOString()}${session.isDemo ? '; SYNTHETIC DEMO DATA' : ''}\n` +
    toCsv(
      ['sku_code', 'bucket', 'erp_qty', 'wms_qty', 'physical_qty', 'erp_minus_wms', 'wms_minus_physical', 'classification', 'physical_state', 'reasons', 'pending_due_at', 'case_no'],
      r.rows.map((x) => [x.skuCode, x.bucket, n(x.erp), n(x.wms), n(x.physical), x.erpWmsDelta ?? 'NOT_COMPARABLE', x.wmsPhysDelta ?? 'NOT_COMPARABLE', x.classification, x.physicalState, x.reasons.map((q) => q.code).join('|'), x.pendingDueAt ?? '', x.caseNo ?? '']),
    );
  return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="talafi-reconciliation-${r.run.cutoffAt.slice(0, 10)}.csv"` } });
});
