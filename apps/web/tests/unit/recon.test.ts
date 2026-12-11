import { describe, it, expect } from 'vitest';
import { reconcile, type InputEvent, type ReconConfig } from '@/lib/domain/recon';

const T = (s: string) => new Date(s);
const cutoff = T('2026-12-10T21:00:00Z');
const cfg: ReconConfig = { erpCutoff: cutoff, wmsCutoff: cutoff, cutoffToleranceMins: 30, postingGraceMins: 240, physicalStaleHours: 72, eventFeedCompleteFrom: T('2026-11-01T00:00:00Z') };
const ev = (p: Partial<InputEvent> & { id: string }): InputEvent => ({ source: 'WMS', sourceEventId: p.id, businessRef: null, type: 'ADJUSTMENT', skuId: 'S1', locationId: 'L1', qty: 0, effectiveAt: T('2026-12-10T10:00:00Z'), recordedAt: T('2026-12-10T10:00:00Z'), reversalOfSourceEventId: null, ...p });

describe('reconcile', () => {
  it('scenario A: three truths ERP 15 / WMS 12 / shelf 10', () => {
    const { rows } = reconcile(
      [{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 15 }],
      [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 12 }],
      [],
      [{ id: 'K1', skuId: 'S1', locationId: 'L1', observedQty: 10, countedAt: T('2026-12-10T20:00:00Z') }],
      cfg,
    );
    const r = rows[0]!;
    expect(r.erpWmsDelta).toBe(3);
    expect(r.wmsPhysDelta).toBe(2);
    expect(r.physicalQty).toBe(10);
    expect(r.classification).toBe('CONFIRMED_DIGITAL_DISCREPANCY');
    expect(r.physicalState).toBe('MISMATCH');
  });

  it('full outer join: missing on either side is not zero', () => {
    const { rows } = reconcile(
      [{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 5 }],
      [{ skuId: 'S2', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 4 }],
      [], [], cfg,
    );
    const s1 = rows.find((r) => r.skuId === 'S1')!;
    const s2 = rows.find((r) => r.skuId === 'S2')!;
    expect(s1.classification).toBe('MISSING_IN_WMS');
    expect(s1.wmsQty).toBeNull();
    expect(s1.erpWmsDelta).toBeNull();
    expect(s2.classification).toBe('MISSING_IN_ERP');
    expect(s2.erpQty).toBeNull();
  });

  it('scenario E: posting within grace is pending, after grace overdue — never adjusted', () => {
    const wmsDamage = ev({ id: 'W1', businessRef: 'DMG-1', type: 'DAMAGE', qty: -2, recordedAt: T('2026-12-10T19:00:00Z'), effectiveAt: T('2026-12-10T19:00:00Z') });
    const input = [[{ skuId: 'S1', clientId: 'C', status: 'SELLABLE' as const, qty: 20 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE' as const, qty: 18 }]] as const;
    const pending = reconcile([...input[0]], [...input[1]], [wmsDamage], [], cfg).rows[0]!;
    expect(pending.classification).toBe('PENDING_POSTING');
    expect(pending.erpQty).toBe(20); // nothing adjusted
    expect(pending.pendingDueAt?.toISOString()).toBe('2026-12-10T23:00:00.000Z');
    const late = reconcile([...input[0]], [...input[1]], [{ ...wmsDamage, recordedAt: T('2026-12-10T12:00:00Z') }], [], cfg).rows[0]!;
    expect(late.classification).toBe('OVERDUE_POSTING');
    // aligned import (ERP posting arrives) -> matched
    const post = ev({ id: 'E1', source: 'ERP', type: 'ERP_POSTING', businessRef: 'DMG-1', qty: -2, locationId: null });
    const aligned = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 18 }], [...input[1]], [wmsDamage, post], [], cfg).rows[0]!;
    expect(aligned.classification).toBe('MATCHED');
  });

  it('duplicate ERP posting with same business reference is only a suspected duplicate', () => {
    const p1 = ev({ id: 'E1', source: 'ERP', type: 'ERP_POSTING', businessRef: 'GR-9', qty: 6, locationId: null, recordedAt: T('2026-12-10T08:00:00Z') });
    const p2 = ev({ id: 'E2', source: 'ERP', type: 'ERP_POSTING', businessRef: 'GR-9', qty: 6, locationId: null, recordedAt: T('2026-12-10T08:05:00Z') });
    const r = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 16 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 10 }], [p1, p2], [], cfg).rows[0]!;
    expect(r.classification).toBe('SUSPECTED_DUPLICATE');
    expect(r.evidence.eventIds.sort()).toEqual(['E1', 'E2']);
  });

  it('reversal pairs are excluded from matching', () => {
    const w = ev({ id: 'W1', businessRef: 'ADJ-1', qty: -3, recordedAt: T('2026-12-09T08:00:00Z') });
    const rev = ev({ id: 'W2', businessRef: 'ADJ-1R', qty: 3, reversalOfSourceEventId: 'W1' });
    const r = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 10 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 10 }], [w, rev], [], cfg).rows[0]!;
    expect(r.classification).toBe('MATCHED');
    expect(r.reasons.map((x) => x.code)).toContain('REVERSAL_PAIR_EXCLUDED');
  });

  it('cutoff mismatch makes rows non-comparable rather than different', () => {
    const r = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 10 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 7 }], [], [], { ...cfg, erpCutoff: T('2026-12-09T21:00:00Z') }).rows[0]!;
    expect(r.classification).toBe('NON_COMPARABLE');
    expect(r.erpWmsDelta).toBeNull();
  });

  it('does not subtract reservations twice', () => {
    // ERP reports net available 8 plus reserved 2 => on-hand 10, equal to WMS 10 (7 free + 3 reserved at loc).
    const net = reconcile(
      [{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 8, netOfReservations: true }, { skuId: 'S1', clientId: 'C', status: 'RESERVED', qty: 2 }],
      [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 7 }, { skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'RESERVED', qty: 3 }],
      [], [], cfg).rows[0]!;
    expect(net.erpQty).toBe(10);
    expect(net.classification).toBe('MATCHED');
    // ERP gross 10 with reserved subset 2: reserved must not be added again.
    const gross = reconcile(
      [{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 10, netOfReservations: false }, { skuId: 'S1', clientId: 'C', status: 'RESERVED', qty: 2 }],
      [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 10 }], [], [], cfg).rows[0]!;
    expect(gross.erpQty).toBe(10);
    // Net figure without the ERP reservation number is not comparable.
    const unknown = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 8, netOfReservations: true }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 10 }], [], [], cfg).rows[0]!;
    expect(unknown.classification).toBe('NON_COMPARABLE');
  });

  it('physical counts: partial scope, stale evidence and roll-forward', () => {
    const erp = [{ skuId: 'S1', clientId: 'C', status: 'SELLABLE' as const, qty: 20 }];
    const wms = [
      { skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE' as const, qty: 12 },
      { skuId: 'S1', clientId: 'C', locationId: 'L2', status: 'SELLABLE' as const, qty: 8 },
    ];
    const partial = reconcile(erp, wms, [], [{ id: 'K1', skuId: 'S1', locationId: 'L1', observedQty: 12, countedAt: T('2026-12-10T20:00:00Z') }], cfg).rows[0]!;
    expect(partial.physicalState).toBe('PARTIAL');
    expect(partial.physicalQty).toBeNull(); // one location never proves the warehouse total
    const stale = reconcile(erp, wms, [], [
      { id: 'K1', skuId: 'S1', locationId: 'L1', observedQty: 12, countedAt: T('2026-12-01T20:00:00Z') },
      { id: 'K2', skuId: 'S1', locationId: 'L2', observedQty: 8, countedAt: T('2026-12-01T20:00:00Z') },
    ], cfg).rows[0]!;
    expect(stale.physicalState).toBe('STALE');
    // Count at 09:00 = 14 at L1, then a pick of -2 at 12:00 => rolled forward 12 = WMS.
    const rolled = reconcile(erp, wms, [ev({ id: 'P1', type: 'PICK', qty: -2, effectiveAt: T('2026-12-10T12:00:00Z') })], [
      { id: 'K1', skuId: 'S1', locationId: 'L1', observedQty: 14, countedAt: T('2026-12-10T09:00:00Z') },
      { id: 'K2', skuId: 'S1', locationId: 'L2', observedQty: 8, countedAt: T('2026-12-10T09:00:00Z') },
    ], cfg).rows[0]!;
    expect(rolled.physicalState).toBe('MATCHED');
    expect(rolled.physicalQty).toBe(20);
    // Without a complete event feed for the window the count is stale, not rolled forward.
    const noFeed = reconcile(erp, wms, [], [
      { id: 'K1', skuId: 'S1', locationId: 'L1', observedQty: 14, countedAt: T('2026-12-10T09:00:00Z') },
      { id: 'K2', skuId: 'S1', locationId: 'L2', observedQty: 8, countedAt: T('2026-12-10T09:00:00Z') },
    ], { ...cfg, eventFeedCompleteFrom: null }).rows[0]!;
    expect(noFeed.physicalState).toBe('STALE');
  });

  it('is deterministic for identical input', () => {
    const a = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 3 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 1 }], [], [], cfg);
    const b = reconcile([{ skuId: 'S1', clientId: 'C', status: 'SELLABLE', qty: 3 }], [{ skuId: 'S1', clientId: 'C', locationId: 'L1', status: 'SELLABLE', qty: 1 }], [], [], cfg);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
