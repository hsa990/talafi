/**
 * Order exposure and readiness (pure).
 *
 * Eligible free stock is allocated once, in a documented deterministic order:
 * earliest dispatch deadline, then earliest authorisation, then order number, then line number.
 * Warehouse-level shortage and pick-location shortage are separate findings.
 */

export type LineState =
  | 'STAGED' // goods already picked/staged for this line
  | 'READY_VERIFIED' // demand covered by fresh, comparable physical evidence
  | 'UNVERIFIED' // ERP and WMS agree and cover demand, but no fresh physical evidence
  | 'POSSIBLE_EXPOSURE' // records disagree or a record cannot cover cumulative demand
  | 'PICK_LOCATION_SHORT' // allocated pick location verified short; warehouse total may still cover
  | 'CONFIRMED_SHORT' // fresh warehouse-wide evidence cannot cover cumulative demand
  | 'UNKNOWN'; // a source is missing / non-comparable

export interface ExpLine {
  lineId: string;
  orderId: string;
  orderNo: string;
  lineNo: number;
  skuId: string;
  qty: number;
  status: 'OPEN' | 'ALLOCATED' | 'PICKING' | 'STAGED' | 'SHIPPED' | 'CANCELLED';
  deadline: Date;
  authorizedAt: Date;
  pickStartAt: Date;
  allocations: { locationId: string; qty: number }[];
}
export interface SkuStock {
  skuId: string;
  erpSellable: number | null;
  wmsSellable: number | null;
  wmsByLocation: Record<string, number>;
  /** Fresh comparable physical quantity by location (rolled forward to cutoff); absent = not verified. */
  verifiedByLocation: Record<string, number>;
  comparable: boolean;
}
export interface LineExposure {
  lineId: string;
  orderId: string;
  orderNo: string;
  lineNo: number;
  skuId: string;
  qty: number;
  state: LineState;
  shortQty: number; // units not coverable under the evidence used for the state (0 when not applicable)
  cumulativeDemand: number;
  /** Positions (sku|location) that must be verified for this line's readiness to be evidence-supported. */
  requiredPositions: string[];
  reasons: string[];
  deadline: string;
  pickStartAt: string;
}

const RANK: Record<LineState, number> = { CONFIRMED_SHORT: 6, PICK_LOCATION_SHORT: 5, POSSIBLE_EXPOSURE: 4, UNKNOWN: 3, UNVERIFIED: 2, READY_VERIFIED: 1, STAGED: 0 };
export const AT_RISK_STATES: LineState[] = ['CONFIRMED_SHORT', 'PICK_LOCATION_SHORT', 'POSSIBLE_EXPOSURE', 'UNKNOWN'];

export function priorityOrder(a: ExpLine, b: ExpLine) {
  return (
    a.deadline.getTime() - b.deadline.getTime() ||
    a.authorizedAt.getTime() - b.authorizedAt.getTime() ||
    a.orderNo.localeCompare(b.orderNo) ||
    a.lineNo - b.lineNo
  );
}

export function computeExposure(lines: ExpLine[], stock: Map<string, SkuStock>): LineExposure[] {
  const active = lines.filter((l) => l.status !== 'SHIPPED' && l.status !== 'CANCELLED').sort(priorityOrder);
  const out: LineExposure[] = [];
  const cumBySku = new Map<string, number>();
  const cumByLoc = new Map<string, number>();
  for (const l of active) {
    const s = stock.get(l.skuId);
    const locs = Object.keys(s?.wmsByLocation ?? {}).sort();
    const required = (l.allocations.length ? l.allocations.map((a) => a.locationId) : locs).map((loc) => `${l.skuId}|${loc}`);
    const base = {
      lineId: l.lineId,
      orderId: l.orderId,
      orderNo: l.orderNo,
      lineNo: l.lineNo,
      skuId: l.skuId,
      qty: l.qty,
      deadline: l.deadline.toISOString(),
      pickStartAt: l.pickStartAt.toISOString(),
    };
    if (l.status === 'STAGED') {
      out.push({ ...base, state: 'STAGED', shortQty: 0, cumulativeDemand: cumBySku.get(l.skuId) ?? 0, requiredPositions: [], reasons: ['GOODS_STAGED'] });
      continue; // staged goods no longer draw on sellable stock
    }
    const cum = (cumBySku.get(l.skuId) ?? 0) + l.qty;
    cumBySku.set(l.skuId, cum);
    const prevCum = cum - l.qty;
    const reasons: string[] = [];
    let state: LineState;
    let shortQty = 0;

    if (!s || !s.comparable || s.erpSellable === null || s.wmsSellable === null) {
      state = 'UNKNOWN';
      reasons.push(!s ? 'NO_STOCK_RECORD' : 'SOURCE_NOT_COMPARABLE');
    } else {
      const allVerified = locs.length > 0 && locs.every((loc) => s.verifiedByLocation[loc] !== undefined);
      if (allVerified) {
        const phys = locs.reduce((a, loc) => a + (s.verifiedByLocation[loc] ?? 0), 0);
        if (cum <= phys) {
          state = 'READY_VERIFIED';
          reasons.push('PHYSICAL_COVERS_DEMAND');
        } else {
          state = 'CONFIRMED_SHORT';
          shortQty = Math.min(l.qty, cum - Math.max(phys, prevCum));
          reasons.push('PHYSICAL_BELOW_CUMULATIVE_DEMAND');
        }
      } else {
        const low = Math.min(s.erpSellable, s.wmsSellable);
        if (s.erpSellable !== s.wmsSellable) reasons.push('ERP_WMS_DISAGREE');
        if (cum > low) {
          state = 'POSSIBLE_EXPOSURE';
          shortQty = Math.min(l.qty, cum - Math.max(low, prevCum));
          reasons.push('LOWER_RECORD_BELOW_CUMULATIVE_DEMAND');
        } else if (s.erpSellable !== s.wmsSellable) {
          state = 'POSSIBLE_EXPOSURE';
          reasons.push('RECORDS_DISAGREE_DEMAND_COVERED_BY_LOWER');
        } else {
          state = 'UNVERIFIED';
          reasons.push('RECORDS_AGREE_NO_FRESH_EVIDENCE');
        }
      }
      // Pick-location check: allocated quantity vs verified quantity at that location.
      for (const a of l.allocations) {
        const v = s.verifiedByLocation[a.locationId];
        if (v === undefined) continue;
        const k = `${l.skuId}|${a.locationId}`;
        const c = (cumByLoc.get(k) ?? 0) + a.qty;
        cumByLoc.set(k, c);
        if (c > v && RANK[state] < RANK.PICK_LOCATION_SHORT) {
          state = 'PICK_LOCATION_SHORT';
          shortQty = Math.min(a.qty, c - v);
          reasons.push('PICK_LOCATION_VERIFIED_SHORT');
        }
      }
    }
    out.push({ ...base, state, shortQty, cumulativeDemand: cum, requiredPositions: required, reasons });
  }
  return out;
}

export function exposureSummary(rows: LineExposure[]) {
  const by = (s: LineState) => rows.filter((r) => r.state === s);
  const atRisk = rows.filter((r) => AT_RISK_STATES.includes(r.state));
  return {
    lines: rows.length,
    atRiskLines: atRisk.length,
    confirmedShortLines: by('CONFIRMED_SHORT').length,
    confirmedShortUnits: by('CONFIRMED_SHORT').reduce((a, r) => a + r.shortQty, 0),
    pickLocationShortLines: by('PICK_LOCATION_SHORT').length,
    possibleExposureLines: by('POSSIBLE_EXPOSURE').length,
    possibleExposureUnits: by('POSSIBLE_EXPOSURE').reduce((a, r) => a + r.shortQty, 0),
    unknownLines: by('UNKNOWN').length,
    unverifiedLines: by('UNVERIFIED').length,
    readyVerifiedLines: by('READY_VERIFIED').length,
    stagedLines: by('STAGED').length,
  };
}
