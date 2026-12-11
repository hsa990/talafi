import { describe, it, expect } from 'vitest';
import { computeExposure, exposureSummary, type ExpLine, type SkuStock } from '@/lib/domain/exposure';

const D = (h: number) => new Date(Date.UTC(2026, 11, 11, h));
const line = (id: string, qty: number, h: number, extra: Partial<ExpLine> = {}): ExpLine => ({ lineId: id, orderId: 'O' + id, orderNo: 'SO-' + id, lineNo: 1, skuId: 'S1', qty, status: 'ALLOCATED', deadline: D(h), authorizedAt: D(0), pickStartAt: D(h - 4), allocations: [], ...extra });

describe('order exposure', () => {
  it('scenario A: 15 demand, verified shelf 10 => exactly 5 units short, no line double-counted', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: 15, wmsSellable: 12, wmsByLocation: { L1: 12 }, verifiedByLocation: { L1: 10 }, comparable: true }]]);
    const rows = computeExposure([line('1', 5, 10), line('2', 5, 12), line('3', 5, 14)], stock);
    expect(rows.map((r) => r.state)).toEqual(['READY_VERIFIED', 'READY_VERIFIED', 'CONFIRMED_SHORT']);
    const s = exposureSummary(rows);
    expect(s.confirmedShortUnits).toBe(5);
    expect(s.confirmedShortLines).toBe(1);
    expect(s.lines).toBe(3);
  });
  it('shared stock is claimed once, by earliest deadline', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: 4, wmsSellable: 4, wmsByLocation: { L1: 4 }, verifiedByLocation: { L1: 4 }, comparable: true }]]);
    const rows = computeExposure([line('late', 4, 20), line('early', 4, 8)], stock);
    expect(rows.find((r) => r.lineId === 'early')!.state).toBe('READY_VERIFIED');
    expect(rows.find((r) => r.lineId === 'late')!.state).toBe('CONFIRMED_SHORT');
    expect(rows.find((r) => r.lineId === 'late')!.shortQty).toBe(4);
  });
  it('records agree without evidence => unverified, not ready', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: 20, wmsSellable: 20, wmsByLocation: { L1: 20 }, verifiedByLocation: {}, comparable: true }]]);
    expect(computeExposure([line('1', 18, 10)], stock)[0]!.state).toBe('UNVERIFIED');
  });
  it('excludes cancelled and shipped demand; staged does not draw on sellable', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: 5, wmsSellable: 5, wmsByLocation: { L1: 5 }, verifiedByLocation: { L1: 5 }, comparable: true }]]);
    const rows = computeExposure([line('c', 9, 6, { status: 'CANCELLED' }), line('s', 9, 6, { status: 'SHIPPED' }), line('st', 3, 7, { status: 'STAGED' }), line('a', 5, 9)], stock);
    expect(rows.map((r) => r.lineId)).toEqual(['st', 'a']);
    expect(rows[1]!.state).toBe('READY_VERIFIED');
  });
  it('non-comparable source => unknown, never ready', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: null, wmsSellable: 5, wmsByLocation: { L1: 5 }, verifiedByLocation: {}, comparable: false }]]);
    expect(computeExposure([line('1', 1, 10)], stock)[0]!.state).toBe('UNKNOWN');
  });
  it('scenario D: pick location short is distinct from warehouse shortage', () => {
    const stock = new Map<string, SkuStock>([['S1', { skuId: 'S1', erpSellable: 15, wmsSellable: 15, wmsByLocation: { A: 10, B: 5 }, verifiedByLocation: { A: 8 }, comparable: true }]]);
    const r = computeExposure([line('1', 10, 10, { allocations: [{ locationId: 'A', qty: 10 }] })], stock)[0]!;
    expect(r.state).toBe('PICK_LOCATION_SHORT');
    expect(r.shortQty).toBe(2);
  });
});
