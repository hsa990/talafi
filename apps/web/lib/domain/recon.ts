/**
 * Deterministic reconciliation engine (pure, no I/O).
 *
 * Compares client ERP (warehouse scope) with FLOW WMS (location scope, aggregated to warehouse
 * scope only because ERP has no locations) at an aligned cutoff, per SKU / owner / stock bucket.
 * Physical counts are compared per location at their own cutoff and rolled forward only through
 * a complete event feed. Unknown, missing and non-comparable are explicit states, never zero.
 */

export type Bucket = 'SELLABLE' | 'OUTBOUND' | 'IN_TRANSIT' | 'QUARANTINE' | 'DAMAGED';
export type CanonicalStatus = 'SELLABLE' | 'RESERVED' | 'PICKED' | 'STAGED' | 'IN_TRANSIT' | 'QUARANTINE' | 'DAMAGED';
export type ReconClass =
  | 'MATCHED'
  | 'PENDING_POSTING'
  | 'OVERDUE_POSTING'
  | 'SUSPECTED_DUPLICATE'
  | 'CONFIRMED_DIGITAL_DISCREPANCY'
  | 'MISSING_IN_ERP'
  | 'MISSING_IN_WMS'
  | 'NON_COMPARABLE';
export type PhysicalState = 'NONE' | 'MATCHED' | 'MISMATCH' | 'STALE' | 'PARTIAL';

export interface ErpInputRow {
  skuId: string;
  clientId: string;
  status: CanonicalStatus;
  qty: number;
  /** Source reports net availability (on-hand minus its own reservations). */
  netOfReservations?: boolean;
}
export interface WmsInputRow {
  skuId: string;
  clientId: string;
  locationId: string;
  status: CanonicalStatus;
  qty: number;
}
export interface InputEvent {
  id: string;
  source: 'ERP' | 'WMS';
  sourceEventId: string;
  businessRef: string | null;
  type: 'RECEIPT' | 'MOVE' | 'PICK' | 'ADJUSTMENT' | 'DAMAGE' | 'RETURN' | 'ERP_POSTING';
  skuId: string;
  locationId: string | null;
  /** Signed effect on SELLABLE on-hand (at locationId for WMS). */
  qty: number;
  effectiveAt: Date;
  recordedAt: Date;
  reversalOfSourceEventId: string | null;
}
export interface InputCount {
  id: string;
  skuId: string;
  locationId: string;
  observedQty: number;
  countedAt: Date;
}
export interface ReconConfig {
  erpCutoff: Date;
  wmsCutoff: Date;
  /** Max |erpCutoff - wmsCutoff| for comparability. */
  cutoffToleranceMins: number;
  postingGraceMins: number;
  physicalStaleHours: number;
  /** Interval for which the event feed is known to be complete (needed to roll counts forward). */
  eventFeedCompleteFrom: Date | null;
  /** Rows whose SKU or status could not be mapped are passed through as non-comparable. */
  unmapped?: { skuId: string; clientId: string; reason: string }[];
}

export interface Reason {
  code: string;
  params?: Record<string, string | number>;
}
export interface LocationEvidence {
  locationId: string;
  wmsQty: number | null;
  countId: string | null;
  observedQty: number | null;
  countedAt: string | null;
  rolledForwardQty: number | null;
  state: 'MATCHED' | 'MISMATCH' | 'STALE' | 'NOT_COUNTED' | 'NOT_IN_WMS';
}
export interface ReconRowResult {
  key: string;
  skuId: string;
  clientId: string;
  bucket: Bucket;
  erpQty: number | null;
  wmsQty: number | null;
  physicalQty: number | null;
  erpWmsDelta: number | null;
  wmsPhysDelta: number | null;
  classification: ReconClass;
  physicalState: PhysicalState;
  reasons: Reason[];
  evidence: { eventIds: string[]; countIds: string[]; locations: LocationEvidence[] };
  pendingDueAt: Date | null;
}
export interface ReconTotals {
  rows: number;
  byClass: Record<ReconClass, number>;
  byPhysical: Record<PhysicalState, number>;
  mismatchedRows: number;
  grossAbsErpWmsDelta: number;
  netErpWmsDelta: number;
}

export const BUCKET_OF: Record<CanonicalStatus, Bucket> = {
  SELLABLE: 'SELLABLE',
  RESERVED: 'SELLABLE', // reservations are claims on sellable on-hand, not separate stock
  PICKED: 'OUTBOUND',
  STAGED: 'OUTBOUND',
  IN_TRANSIT: 'IN_TRANSIT',
  QUARANTINE: 'QUARANTINE',
  DAMAGED: 'DAMAGED',
};

const MIN = 60_000;
const keyOf = (sku: string, client: string, bucket: Bucket) => `${sku}|${client}|${bucket}`;

/** Normalise ERP rows to on-hand per bucket without double-subtracting reservations. */
function normaliseErp(rows: ErpInputRow[]) {
  const out = new Map<string, { qty: number; reasons: Reason[]; nonComparable?: string }>();
  // Net-availability rows need the ERP's own reservation figure added back to reach on-hand.
  const erpReserved = new Map<string, number>();
  for (const r of rows) if (r.status === 'RESERVED') erpReserved.set(`${r.skuId}|${r.clientId}`, (erpReserved.get(`${r.skuId}|${r.clientId}`) ?? 0) + r.qty);
  // Is the SELLABLE figure net of reservations (disjoint from RESERVED) or gross (RESERVED is a subset)?
  const sellableIsNet = new Map<string, boolean>();
  for (const r of rows) if (r.status === 'SELLABLE') sellableIsNet.set(`${r.skuId}|${r.clientId}`, !!r.netOfReservations);
  for (const r of rows) {
    const bucket = BUCKET_OF[r.status];
    const k = keyOf(r.skuId, r.clientId, bucket);
    const sk = `${r.skuId}|${r.clientId}`;
    const cur = out.get(k) ?? { qty: 0, reasons: [] };
    if (r.status === 'SELLABLE' && r.netOfReservations) {
      const res = erpReserved.get(sk);
      if (res === undefined) cur.nonComparable = 'NET_AVAILABILITY_WITHOUT_RESERVATIONS';
      else cur.reasons.push({ code: 'ERP_NET_ADDED_BACK_RESERVED', params: { reserved: res } });
      cur.qty += r.qty;
    } else if (r.status === 'RESERVED') {
      // Add reservations back only when SELLABLE was reported net; a gross figure already contains them.
      if (sellableIsNet.get(sk) !== false) cur.qty += r.qty;
      else cur.reasons.push({ code: 'ERP_RESERVED_SUBSET_OF_GROSS', params: { reserved: r.qty } });
    } else {
      cur.qty += r.qty;
    }
    out.set(k, cur);
  }
  return out;
}

export function reconcile(
  erp: ErpInputRow[],
  wms: WmsInputRow[],
  events: InputEvent[],
  counts: InputCount[],
  cfg: ReconConfig,
): { rows: ReconRowResult[]; totals: ReconTotals } {
  const cutoffGapMins = Math.abs(cfg.erpCutoff.getTime() - cfg.wmsCutoff.getTime()) / MIN;
  const cutoffComparable = cutoffGapMins <= cfg.cutoffToleranceMins;
  const cutoff = cfg.wmsCutoff;

  const erpMap = normaliseErp(erp);
  const wmsMap = new Map<string, { qty: number; byLoc: Map<string, number> }>();
  for (const r of wms) {
    const k = keyOf(r.skuId, r.clientId, BUCKET_OF[r.status]);
    const cur = wmsMap.get(k) ?? { qty: 0, byLoc: new Map() };
    cur.qty += r.qty;
    if (BUCKET_OF[r.status] === 'SELLABLE') cur.byLoc.set(r.locationId, (cur.byLoc.get(r.locationId) ?? 0) + r.qty);
    wmsMap.set(k, cur);
  }
  const unmapped = new Map((cfg.unmapped ?? []).map((u) => [`${u.skuId}|${u.clientId}`, u.reason]));

  // Reversed events cancel out of matching (both the original and the reversal).
  const reversed = new Set(events.filter((e) => e.reversalOfSourceEventId).flatMap((e) => [e.sourceEventId, e.reversalOfSourceEventId!]));
  const live = events.filter((e) => !reversed.has(e.sourceEventId) && e.effectiveAt <= cutoff && e.recordedAt <= cutoff);
  const reversalIds = events.filter((e) => reversed.has(e.sourceEventId)).map((e) => e.id);

  const skuEvents = new Map<string, InputEvent[]>();
  for (const e of live) {
    const list = skuEvents.get(e.skuId) ?? [];
    list.push(e);
    skuEvents.set(e.skuId, list);
  }

  const latestCount = new Map<string, InputCount>(); // sku|loc -> latest count at or before cutoff
  for (const c of counts) {
    if (c.countedAt > cutoff) continue; // evidence after the cutoff belongs to a later run
    const k = `${c.skuId}|${c.locationId}`;
    const prev = latestCount.get(k);
    if (!prev || prev.countedAt < c.countedAt) latestCount.set(k, c);
  }

  const keys = new Set<string>([...erpMap.keys(), ...wmsMap.keys()]);
  const rows: ReconRowResult[] = [];
  for (const k of [...keys].sort()) {
    const [skuId, clientId, bucket] = k.split('|') as [string, string, Bucket];
    const e = erpMap.get(k);
    const w = wmsMap.get(k);
    const reasons: Reason[] = [...(e?.reasons ?? [])];
    const evidence: ReconRowResult['evidence'] = { eventIds: [], countIds: [], locations: [] };
    let classification: ReconClass;
    let pendingDueAt: Date | null = null;
    const erpQty = e ? e.qty : null;
    const wmsQty = w ? w.qty : null;
    let erpWmsDelta: number | null = null;

    const um = unmapped.get(`${skuId}|${clientId}`);
    if (!cutoffComparable) {
      classification = 'NON_COMPARABLE';
      reasons.push({ code: 'CUTOFF_MISMATCH', params: { gapMins: Math.round(cutoffGapMins) } });
    } else if (um) {
      classification = 'NON_COMPARABLE';
      reasons.push({ code: um });
    } else if (e?.nonComparable) {
      classification = 'NON_COMPARABLE';
      reasons.push({ code: e.nonComparable });
    } else if (!e) {
      classification = 'MISSING_IN_ERP';
      reasons.push({ code: 'NO_ERP_RECORD' });
    } else if (!w) {
      classification = 'MISSING_IN_WMS';
      reasons.push({ code: 'NO_WMS_RECORD' });
    } else {
      erpWmsDelta = e.qty - w.qty;
      if (w.byLoc.size > 1) reasons.push({ code: 'WMS_AGGREGATED', params: { locations: w.byLoc.size } });
      if (erpWmsDelta === 0) {
        classification = 'MATCHED';
      } else {
        const r = explainDelta(erpWmsDelta, bucket, skuEvents.get(skuId) ?? [], cutoff, cfg.postingGraceMins);
        classification = r.classification;
        reasons.push(...r.reasons);
        evidence.eventIds.push(...r.eventIds);
        pendingDueAt = r.pendingDueAt;
      }
    }
    if (reversalIds.length) {
      const rIds = events.filter((ev) => ev.skuId === skuId && reversed.has(ev.sourceEventId)).map((ev) => ev.id);
      if (rIds.length) {
        reasons.push({ code: 'REVERSAL_PAIR_EXCLUDED', params: { events: rIds.length } });
        evidence.eventIds.push(...rIds);
      }
    }

    // Physical comparison (SELLABLE bucket only, location by location).
    let physicalState: PhysicalState = 'NONE';
    let physicalQty: number | null = null;
    let wmsPhysDelta: number | null = null;
    if (bucket === 'SELLABLE') {
      const locIds = new Set<string>(w ? [...w.byLoc.keys()] : []);
      for (const ck of latestCount.keys()) if (ck.startsWith(`${skuId}|`)) locIds.add(ck.split('|')[1]!);
      let counted = 0;
      let comparable = 0;
      let stale = 0;
      let sumPhys = 0;
      let anyMismatch = false;
      for (const locId of [...locIds].sort()) {
        const wq = w?.byLoc.get(locId) ?? null;
        const c = latestCount.get(`${skuId}|${locId}`);
        if (!c) {
          evidence.locations.push({ locationId: locId, wmsQty: wq, countId: null, observedQty: null, countedAt: null, rolledForwardQty: null, state: 'NOT_COUNTED' });
          continue;
        }
        counted++;
        evidence.countIds.push(c.id);
        const ageH = (cutoff.getTime() - c.countedAt.getTime()) / 3_600_000;
        const feedCovers = cfg.eventFeedCompleteFrom !== null && cfg.eventFeedCompleteFrom <= c.countedAt;
        if (ageH > cfg.physicalStaleHours || !feedCovers) {
          stale++;
          evidence.locations.push({ locationId: locId, wmsQty: wq, countId: c.id, observedQty: c.observedQty, countedAt: c.countedAt.toISOString(), rolledForwardQty: null, state: 'STALE' });
          continue;
        }
        // Roll forward through WMS events at this location between count and cutoff.
        const between = (skuEvents.get(skuId) ?? []).filter(
          (ev) => ev.source === 'WMS' && ev.locationId === locId && ev.effectiveAt > c.countedAt && ev.effectiveAt <= cutoff,
        );
        const rolled = c.observedQty + between.reduce((s, ev) => s + ev.qty, 0);
        evidence.eventIds.push(...between.map((ev) => ev.id));
        comparable++;
        sumPhys += rolled;
        const state = wq === null ? 'NOT_IN_WMS' : rolled === wq ? 'MATCHED' : 'MISMATCH';
        if (state !== 'MATCHED') anyMismatch = true;
        evidence.locations.push({ locationId: locId, wmsQty: wq, countId: c.id, observedQty: c.observedQty, countedAt: c.countedAt.toISOString(), rolledForwardQty: rolled, state });
      }
      if (counted === 0) physicalState = 'NONE';
      else if (comparable === locIds.size && locIds.size > 0) {
        physicalQty = sumPhys;
        wmsPhysDelta = wmsQty === null ? null : wmsQty - sumPhys;
        physicalState = anyMismatch || (wmsPhysDelta !== null && wmsPhysDelta !== 0) ? 'MISMATCH' : 'MATCHED';
      } else if (stale > 0 && comparable === 0) physicalState = 'STALE';
      else {
        physicalState = 'PARTIAL';
        reasons.push({ code: 'PHYSICAL_PARTIAL_SCOPE', params: { counted: comparable, locations: locIds.size } });
      }
      if (physicalState === 'STALE') reasons.push({ code: 'PHYSICAL_STALE', params: { hours: cfg.physicalStaleHours } });
    }

    rows.push({
      key: k,
      skuId,
      clientId,
      bucket,
      erpQty,
      wmsQty,
      physicalQty,
      erpWmsDelta,
      wmsPhysDelta,
      classification,
      physicalState,
      reasons,
      evidence: { ...evidence, eventIds: [...new Set(evidence.eventIds)] },
      pendingDueAt,
    });
  }
  return { rows, totals: totalsOf(rows) };
}

/**
 * Try to explain a non-zero ERP-WMS delta from the event history.
 * - WMS events with a business reference and no matching ERP posting: pending (within grace) / overdue.
 * - ERP postings sharing a business reference with different source IDs: duplicate *candidates* only.
 */
function explainDelta(delta: number, bucket: Bucket, events: InputEvent[], cutoff: Date, graceMins: number) {
  const reasons: Reason[] = [];
  const eventIds: string[] = [];
  let pendingDueAt: Date | null = null;
  if (bucket !== 'SELLABLE') {
    return { classification: 'CONFIRMED_DIGITAL_DISCREPANCY' as ReconClass, reasons: [{ code: 'UNEXPLAINED_DELTA' }], eventIds, pendingDueAt };
  }
  const erpPostings = events.filter((e) => e.source === 'ERP');
  const wmsEvents = events.filter((e) => e.source === 'WMS' && e.businessRef && e.type !== 'MOVE');

  // 1) Unposted WMS events (no ERP posting with same business reference and quantity).
  const postedRefs = new Map<string, InputEvent[]>();
  for (const p of erpPostings) if (p.businessRef) postedRefs.set(p.businessRef, [...(postedRefs.get(p.businessRef) ?? []), p]);
  const unposted = wmsEvents.filter((ev) => !(postedRefs.get(ev.businessRef!) ?? []).some((p) => p.qty === ev.qty));
  const unpostedSum = unposted.reduce((s, ev) => s + ev.qty, 0);

  // 2) Duplicate candidates: >1 ERP postings with same reference and quantity, different source IDs.
  const dupExtra: InputEvent[] = [];
  for (const [, list] of postedRefs) {
    if (list.length > 1) {
      const sorted = [...list].sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
      for (const extra of sorted.slice(1)) if (extra.qty === sorted[0]!.qty) dupExtra.push(extra);
    }
  }
  const dupSum = dupExtra.reduce((s, ev) => s + ev.qty, 0);

  // ERP - WMS = delta. If ERP lacks WMS effects: erp + unpostedSum == wms  =>  delta == -unpostedSum.
  if (unposted.length && delta === -unpostedSum) {
    const overdue = unposted.filter((ev) => cutoff.getTime() - ev.recordedAt.getTime() > graceMins * MIN);
    eventIds.push(...unposted.map((e) => e.id));
    const due = Math.min(...unposted.map((ev) => ev.recordedAt.getTime() + graceMins * MIN));
    pendingDueAt = new Date(due);
    if (overdue.length) {
      reasons.push({ code: 'POSTING_OVERDUE', params: { events: overdue.length, graceMins } });
      return { classification: 'OVERDUE_POSTING' as ReconClass, reasons, eventIds, pendingDueAt };
    }
    reasons.push({ code: 'POSTING_WITHIN_GRACE', params: { events: unposted.length, graceMins } });
    return { classification: 'PENDING_POSTING' as ReconClass, reasons, eventIds, pendingDueAt };
  }
  // If ERP double-counted a posting: erp - dupSum == wms  =>  delta == dupSum.
  if (dupExtra.length && delta === dupSum) {
    eventIds.push(...dupExtra.map((e) => e.id));
    for (const d of dupExtra) {
      const orig = (postedRefs.get(d.businessRef!) ?? []).filter((p) => p.id !== d.id).map((p) => p.id);
      eventIds.push(...orig);
    }
    reasons.push({ code: 'DUPLICATE_POSTING_CANDIDATE', params: { postings: dupExtra.length } });
    return { classification: 'SUSPECTED_DUPLICATE' as ReconClass, reasons, eventIds: [...new Set(eventIds)], pendingDueAt };
  }
  if (unposted.length) {
    reasons.push({ code: 'PARTIAL_POSTING_EXPLANATION', params: { explained: -unpostedSum, delta } });
    eventIds.push(...unposted.map((e) => e.id));
  }
  reasons.push({ code: 'UNEXPLAINED_DELTA' });
  return { classification: 'CONFIRMED_DIGITAL_DISCREPANCY' as ReconClass, reasons, eventIds, pendingDueAt };
}

export function totalsOf(rows: ReconRowResult[]): ReconTotals {
  const byClass = Object.fromEntries(
    (['MATCHED', 'PENDING_POSTING', 'OVERDUE_POSTING', 'SUSPECTED_DUPLICATE', 'CONFIRMED_DIGITAL_DISCREPANCY', 'MISSING_IN_ERP', 'MISSING_IN_WMS', 'NON_COMPARABLE'] as ReconClass[]).map((c) => [c, 0]),
  ) as Record<ReconClass, number>;
  const byPhysical = { NONE: 0, MATCHED: 0, MISMATCH: 0, STALE: 0, PARTIAL: 0 } as Record<PhysicalState, number>;
  let gross = 0;
  let net = 0;
  for (const r of rows) {
    byClass[r.classification]++;
    byPhysical[r.physicalState]++;
    if (r.erpWmsDelta !== null) {
      gross += Math.abs(r.erpWmsDelta);
      net += r.erpWmsDelta;
    }
  }
  return {
    rows: rows.length,
    byClass,
    byPhysical,
    mismatchedRows: rows.filter((r) => r.classification !== 'MATCHED' || r.physicalState === 'MISMATCH').length,
    grossAbsErpWmsDelta: gross,
    netErpWmsDelta: net,
  };
}
