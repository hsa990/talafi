import { describe, it, expect } from 'vitest';
import { traceHypotheses, FLOW_CATEGORY, FLOW_CATEGORIES, type FieldReportLite } from '@/lib/domain/hypotheses';
import type { InputEvent, ReconRowResult } from '@/lib/domain/recon';

const at = new Date('2026-11-16T09:15:00Z');
function row(wmsPhysDelta: number): ReconRowResult {
  return {
    key: 'A-1187|SELLABLE', skuId: 'A-1187', clientId: 'C1', bucket: 'SELLABLE',
    erpQty: 120, wmsQty: 64, physicalQty: 64 - wmsPhysDelta, erpWmsDelta: 56, wmsPhysDelta,
    classification: 'MATCHED', physicalState: 'MISMATCH', reasons: [], pendingDueAt: null,
    evidence: { eventIds: [], countIds: ['cc1'], locations: [{ locationId: 'L-07-14-B', wmsQty: 64, countId: 'cc1', observedQty: 64 - wmsPhysDelta, countedAt: at.toISOString(), rolledForwardQty: 64 - wmsPhysDelta, state: 'MISMATCH' }] },
  };
}
const ev = (type: InputEvent['type'], qty: number): InputEvent => ({ id: `e-${type}-${qty}`, source: 'WMS', sourceEventId: `s-${type}`, businessRef: null, type, skuId: 'A-1187', locationId: 'L-07-14-B', qty, effectiveAt: at, recordedAt: at, reversalOfSourceEventId: null });
const report = (kind: 'DAMAGE' | 'RETURN', quantity: number, acked = false): FieldReportLite => ({ id: `r-${kind}`, kind, locationId: 'L-07-14-B', quantity, createdAt: at, sourceAckAt: acked ? at : null });

describe('root-cause hypotheses for the six FLOW categories', () => {
  it('flags an unbooked return as the leading cause when it matches the surplus exactly', () => {
    const h = traceHypotheses(row(-12), [], [], [report('RETURN', 12)]);
    expect(h[0]).toMatchObject({ code: 'RETURNS_NOT_BOOKED', score: 75 });
    expect(h[0]!.evidence.reportIds).toEqual(['r-RETURN']);
  });

  it('keeps an unbooked return as a weaker hypothesis when the quantities differ', () => {
    const h = traceHypotheses(row(-5), [], [], [report('RETURN', 12)]);
    expect(h.find((x) => x.code === 'RETURNS_NOT_BOOKED')?.score).toBe(45);
  });

  it('ignores returns the source has already acknowledged', () => {
    const h = traceHypotheses(row(-12), [], [], [report('RETURN', 12, true)]);
    expect(h.map((x) => x.code)).not.toContain('RETURNS_NOT_BOOKED');
  });

  it('suggests a receiving discrepancy when the gap equals a recent receipt at the location', () => {
    const h = traceHypotheses(row(48), [ev('RECEIPT', 48)], [], []);
    expect(h.map((x) => x.code)).toContain('RECEIVING_DISCREPANCY');
    expect(h.find((x) => x.code === 'RECEIVING_DISCREPANCY')!.missingInfo).toEqual(['ASN_OR_DELIVERY_NOTE']);
  });

  it('does not suggest a receiving discrepancy when no receipt matches', () => {
    const h = traceHypotheses(row(30), [ev('RECEIPT', 48)], [], []);
    expect(h.map((x) => x.code)).toEqual(['UNEXPLAINED']);
  });

  it('maps every hypothesis code to one of the six FLOW categories, except unexplained', () => {
    const mapped = Object.entries(FLOW_CATEGORY).filter(([, c]) => c !== null).map(([, c]) => c);
    expect(new Set(mapped)).toEqual(new Set(FLOW_CATEGORIES));
    expect(FLOW_CATEGORY.UNEXPLAINED).toBeNull();
  });
});
