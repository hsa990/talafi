/**
 * TALAFI Trace: deterministic evidence checks that rank *suspected* root causes.
 * Each hypothesis lists the exact evidence IDs it rests on and the information still missing.
 * Nothing here confirms a root cause; confirmation requires an authorised review with a reason.
 */
import type { InputEvent, InputCount, ReconRowResult } from './recon';

export interface FieldReportLite {
  id: string;
  kind: 'DAMAGE' | 'RETURN';
  locationId: string;
  quantity: number;
  createdAt: Date;
  sourceAckAt: Date | null;
}
export interface Hypothesis {
  code:
    | 'POSTING_DELAY'
    | 'POSTING_OVERDUE'
    | 'DUPLICATE_POSTING'
    | 'UNRECORDED_DAMAGE'
    | 'WRONG_LOCATION'
    | 'PICK_QUANTITY_ERROR'
    | 'UNEXPLAINED';
  score: number; // 0-100 evidence strength for ranking only, not a probability
  evidence: { eventIds: string[]; countIds: string[]; reportIds: string[] };
  missingInfo: string[];
}

export function traceHypotheses(row: ReconRowResult, events: InputEvent[], counts: InputCount[], reports: FieldReportLite[]): Hypothesis[] {
  const out: Hypothesis[] = [];
  const ev = { eventIds: [] as string[], countIds: [] as string[], reportIds: [] as string[] };
  if (row.classification === 'PENDING_POSTING')
    out.push({ code: 'POSTING_DELAY', score: 80, evidence: { ...ev, eventIds: row.evidence.eventIds }, missingInfo: ['ERP_POSTING_CONFIRMATION'] });
  if (row.classification === 'OVERDUE_POSTING')
    out.push({ code: 'POSTING_OVERDUE', score: 85, evidence: { ...ev, eventIds: row.evidence.eventIds }, missingInfo: ['ERP_POSTING_CONFIRMATION', 'SOURCE_OWNER_RESPONSE'] });
  if (row.classification === 'SUSPECTED_DUPLICATE')
    out.push({ code: 'DUPLICATE_POSTING', score: 70, evidence: { ...ev, eventIds: row.evidence.eventIds }, missingInfo: ['SOURCE_DOCUMENT_REVIEW'] });

  const short = row.wmsPhysDelta !== null && row.wmsPhysDelta > 0 ? row.wmsPhysDelta : 0;
  const mismatchLocs = row.evidence.locations.filter((l) => l.state === 'MISMATCH' || l.state === 'NOT_IN_WMS');
  // Damage reported physically but not reflected in the source records (or not acknowledged).
  const unackedDamage = reports.filter((r) => r.kind === 'DAMAGE' && !r.sourceAckAt);
  if (unackedDamage.length) {
    const qty = unackedDamage.reduce((a, r) => a + r.quantity, 0);
    out.push({
      code: 'UNRECORDED_DAMAGE',
      score: short && qty === short ? 75 : 45,
      evidence: { ...ev, reportIds: unackedDamage.map((r) => r.id), countIds: row.evidence.countIds },
      missingInfo: ['SOURCE_DAMAGE_POSTING'],
    });
  }
  // Wrong location: surplus found at one location while another is short.
  const surplus = row.evidence.locations.filter((l) => l.rolledForwardQty !== null && (l.wmsQty ?? 0) < l.rolledForwardQty);
  const deficit = row.evidence.locations.filter((l) => l.rolledForwardQty !== null && (l.wmsQty ?? 0) > l.rolledForwardQty);
  if (surplus.length && deficit.length) {
    out.push({
      code: 'WRONG_LOCATION',
      score: 70,
      evidence: { ...ev, countIds: [...surplus, ...deficit].map((l) => l.countId!).filter(Boolean) },
      missingInfo: ['MOVE_TRANSACTION_FOR_SURPLUS_LOCATION'],
    });
  }
  // Pick quantity error: a physical shortfall equal to a recent pick quantity at the same location.
  if (short) {
    const picks = events.filter((e) => e.type === 'PICK' && mismatchLocs.some((l) => l.locationId === e.locationId) && Math.abs(e.qty) === short);
    if (picks.length)
      out.push({ code: 'PICK_QUANTITY_ERROR', score: 40, evidence: { ...ev, eventIds: picks.map((p) => p.id), countIds: row.evidence.countIds }, missingInfo: ['PICKER_CONFIRMATION', 'DISPATCH_RECORD'] });
  }
  if (!out.length && (row.classification !== 'MATCHED' || row.physicalState === 'MISMATCH'))
    out.push({
      code: 'UNEXPLAINED',
      score: 10,
      evidence: { ...ev, eventIds: row.evidence.eventIds, countIds: row.evidence.countIds },
      missingInfo: row.physicalState === 'NONE' || row.physicalState === 'STALE' ? ['FRESH_BLIND_COUNT'] : ['EVENT_HISTORY_FOR_WINDOW'],
    });
  void counts;
  return out.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
}
