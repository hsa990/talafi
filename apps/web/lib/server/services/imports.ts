/**
 * CSV import pipeline: validate -> quarantine bad rows -> persist accepted rows with provenance.
 * No silent conversions or corrections. Same file twice = DUPLICATE batch (idempotent replay).
 * Events are unique per (tenant, source, sourceEventId); a repeated ID with different content is rejected.
 */
import { createHash } from 'node:crypto';
import type { ImportKind, Prisma, Source, StockStatus } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import { AppError } from '../errors';
import type { Actor } from '../actor';
import { parseCsv } from '@/lib/domain/csv';

export const MAX_IMPORT_ROWS = 50_000;
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

export const TEMPLATES: Record<ImportKind, { columns: string[]; required: string[]; example: string[] }> = {
  ERP_SNAPSHOT: { columns: ['sku_code', 'client_code', 'erp_status', 'quantity', 'uom', 'cutoff_at'], required: ['sku_code', 'client_code', 'erp_status', 'quantity', 'uom', 'cutoff_at'], example: ['SKU-70015', 'CLT-A', 'UNRESTRICTED', '15', 'EA', '2026-12-10T21:00:00Z'] },
  WMS_SNAPSHOT: { columns: ['sku_code', 'client_code', 'location_code', 'wms_status', 'quantity', 'uom', 'cutoff_at'], required: ['sku_code', 'client_code', 'location_code', 'wms_status', 'quantity', 'uom', 'cutoff_at'], example: ['SKU-70015', 'CLT-A', 'M-05-01', 'AVAILABLE', '12', 'EA', '2026-12-10T21:00:00Z'] },
  EVENTS: { columns: ['source', 'source_event_id', 'business_ref', 'event_type', 'sku_code', 'location_code', 'quantity', 'uom', 'effective_at', 'recorded_at', 'reversal_of'], required: ['source', 'source_event_id', 'event_type', 'sku_code', 'quantity', 'uom', 'effective_at', 'recorded_at'], example: ['WMS', 'W-1', 'DMG-1', 'DAMAGE', 'SKU-70063', 'M-10-01', '-2', 'EA', '2026-12-10T18:30:00Z', '2026-12-10T18:32:00Z', ''] },
  ORDERS: { columns: ['order_no', 'customer_ref', 'client_code', 'line_no', 'sku_code', 'quantity', 'uom', 'status', 'priority', 'authorized_at', 'dispatch_deadline', 'pick_start_at', 'alloc_location', 'alloc_qty'], required: ['order_no', 'client_code', 'line_no', 'sku_code', 'quantity', 'uom', 'status', 'authorized_at', 'dispatch_deadline', 'pick_start_at'], example: ['SO-10015', 'CUST-5521', 'CLT-A', '1', 'SKU-70015', '5', 'EA', 'ALLOCATED', '2', '2026-12-09T09:00:00Z', '2026-12-11T13:00:00Z', '2026-12-11T10:00:00Z', 'M-05-01', '5'] },
  COUNTS: { columns: ['sku_code', 'location_code', 'observed_qty', 'uom', 'counted_at', 'count_type', 'system_qty_at_count'], required: ['sku_code', 'location_code', 'observed_qty', 'uom', 'counted_at'], example: ['SKU-70015', 'M-05-01', '10', 'EA', '2026-12-10T19:30:00Z', 'BLIND_COUNT', ''] },
  MONTHLY_METRICS: { columns: ['month', 'root_cause', 'cause_status', 'oversold_lines', 'adjustment_count', 'adjustment_gross_sar'], required: ['month', 'root_cause', 'cause_status', 'oversold_lines', 'adjustment_count'], example: ['2026-11', 'POSTING_DELAY', 'CONFIRMED', '5', '14', '5740.00'] },
};

interface RowError {
  rowNumber: number;
  field: string | null;
  code: string;
  message: string;
  raw: Record<string, string>;
}
export interface ImportPreview {
  kind: ImportKind;
  fileName: string;
  checksum: string;
  header: string[];
  missingColumns: string[];
  unknownColumns: string[];
  rowCount: number;
  acceptedCount: number;
  rejectedCount: number;
  duplicateEventCount: number;
  cutoffAt: string | null;
  duplicateOfBatchId: string | null;
  sample: Record<string, string | number | null>[];
  errors: RowError[];
  errorCodes: Record<string, number>;
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const INT = /^-?\d+$/;
const parseTime = (v: string) => (ISO.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v) : null);

interface Ctx {
  skus: Map<string, { id: string; clientId: string; baseUom: string }>;
  aliases: Map<string, { skuId: string; uom: string; factor: number }>;
  clients: Map<string, string>;
  locations: Map<string, string>;
  statusMap: Map<string, { status: StockStatus; net: boolean }>;
}

async function loadCtx(tenantId: string): Promise<Ctx> {
  const [skus, aliases, clients, locs, maps] = await Promise.all([
    db.sku.findMany({ where: { tenantId }, select: { id: true, code: true, clientId: true, baseUom: true } }),
    db.skuAlias.findMany({ where: { tenantId } }),
    db.client.findMany({ where: { tenantId } }),
    db.location.findMany({ where: { tenantId }, select: { id: true, code: true } }),
    db.inventoryStatusMapping.findMany({ where: { tenantId } }),
  ]);
  return {
    skus: new Map(skus.map((s) => [s.code, s])),
    aliases: new Map(aliases.map((a) => [`${a.source}|${a.alias}`, a])),
    clients: new Map(clients.map((c) => [c.code, c.id])),
    locations: new Map(locs.map((l) => [l.code, l.id])),
    statusMap: new Map(maps.map((m) => [`${m.source}|${m.rawStatus}`, { status: m.status, net: m.netOfReservations }])),
  };
}

type Normalised = Record<string, unknown>;

function validateRow(kind: ImportKind, r: Record<string, string>, c: Ctx, errs: (field: string | null, code: string, msg: string) => void): Normalised | null {
  const before = { n: 0 };
  const fail = (field: string | null, code: string, msg: string) => {
    before.n++;
    errs(field, code, msg);
  };
  for (const req of TEMPLATES[kind].required) if (!r[req]?.trim()) fail(req, 'REQUIRED', `${req} is required`);
  if (before.n) return null;
  const int = (f: string, min?: number) => {
    const v = r[f]!.trim();
    if (!INT.test(v)) {
      fail(f, 'NOT_INTEGER', `${f} must be a whole number in base units (got "${v.slice(0, 20)}")`);
      return 0;
    }
    const n = Number(v);
    if (Math.abs(n) > 10_000_000) fail(f, 'OUT_OF_RANGE', `${f} is out of range`);
    if (min !== undefined && n < min) fail(f, 'NEGATIVE', `${f} cannot be below ${min}`);
    return n;
  };
  const time = (f: string) => {
    const d = parseTime(r[f]!.trim());
    if (!d) fail(f, 'BAD_TIMESTAMP', `${f} must be ISO-8601 with timezone (e.g. 2026-12-10T21:00:00Z)`);
    return d;
  };
  const resolveSku = (source: Source | null) => {
    const code = r.sku_code!.trim();
    const direct = c.skus.get(code);
    if (direct) return { ...direct, factor: 1, uom: direct.baseUom };
    const a = source ? c.aliases.get(`${source}|${code}`) : undefined;
    if (a) {
      const s = [...c.skus.values()].find((x) => x.id === a.skuId)!;
      return { ...s, factor: a.factor, uom: a.uom };
    }
    fail('sku_code', 'UNKNOWN_SKU', `SKU "${code.slice(0, 40)}" is not mapped for this tenant`);
    return null;
  };
  const checkUom = (sku: { uom: string } | null) => {
    if (sku && r.uom!.trim() !== sku.uom) fail('uom', 'UOM_UNMAPPED', `UOM "${r.uom}" has no approved conversion to ${sku.uom}`);
  };
  const checkClient = (sku: { clientId: string } | null) => {
    if (!r.client_code) return null;
    const cid = c.clients.get(r.client_code.trim());
    if (!cid) fail('client_code', 'UNKNOWN_CLIENT', 'Client not found');
    else if (sku && sku.clientId !== cid) fail('client_code', 'OWNERSHIP_MISMATCH', 'SKU belongs to a different client');
    return cid ?? null;
  };
  const loc = (f: string, required: boolean) => {
    const v = r[f]?.trim();
    if (!v) {
      if (required) fail(f, 'REQUIRED', `${f} is required`);
      return null;
    }
    const id = c.locations.get(v);
    if (!id) fail(f, 'UNKNOWN_LOCATION', `Location "${v.slice(0, 30)}" not found`);
    return id ?? null;
  };

  switch (kind) {
    case 'ERP_SNAPSHOT':
    case 'WMS_SNAPSHOT': {
      const source: Source = kind === 'ERP_SNAPSHOT' ? 'ERP' : 'WMS';
      const sku = resolveSku(source);
      checkUom(sku);
      const clientId = checkClient(sku);
      const raw = (kind === 'ERP_SNAPSHOT' ? r.erp_status : r.wms_status)!.trim();
      const st = c.statusMap.get(`${source}|${raw}`);
      if (!st) fail(kind === 'ERP_SNAPSHOT' ? 'erp_status' : 'wms_status', 'UNMAPPED_STATUS', `Status "${raw.slice(0, 30)}" has no approved mapping`);
      const qty = int('quantity', 0);
      const cutoff = time('cutoff_at');
      const locationId = kind === 'WMS_SNAPSHOT' ? loc('location_code', true) : null;
      if (before.n || !sku) return null;
      return { skuId: sku.id, clientId, locationId, status: st!.status, rawStatus: raw, quantity: qty * sku.factor, cutoffAt: cutoff, net: st!.net };
    }
    case 'EVENTS': {
      const source = r.source!.trim();
      if (source !== 'ERP' && source !== 'WMS') fail('source', 'BAD_SOURCE', 'source must be ERP or WMS');
      const type = r.event_type!.trim();
      if (!['RECEIPT', 'MOVE', 'PICK', 'ADJUSTMENT', 'DAMAGE', 'RETURN', 'ERP_POSTING'].includes(type)) fail('event_type', 'BAD_EVENT_TYPE', 'Unknown event type');
      const sku = resolveSku(source as Source);
      checkUom(sku);
      const qty = int('quantity');
      const eff = time('effective_at');
      const rec = time('recorded_at');
      const locationId = loc('location_code', source === 'WMS');
      if (before.n || !sku) return null;
      return { source, sourceEventId: r.source_event_id!.trim().slice(0, 80), businessRef: r.business_ref?.trim() || null, type, skuId: sku.id, locationId, quantity: qty * sku.factor, effectiveAt: eff, recordedAt: rec, reversalOf: r.reversal_of?.trim() || null };
    }
    case 'ORDERS': {
      const sku = resolveSku(null);
      checkUom(sku);
      const clientId = checkClient(sku);
      const status = r.status!.trim();
      if (!['OPEN', 'ALLOCATED', 'PICKING', 'STAGED', 'SHIPPED', 'CANCELLED'].includes(status)) fail('status', 'BAD_STATUS', 'Unknown order status');
      const qty = int('quantity', 1);
      const lineNo = int('line_no', 1);
      const auth = time('authorized_at');
      const dl = time('dispatch_deadline');
      const pk = time('pick_start_at');
      const allocLoc = loc('alloc_location', false);
      const allocQty = r.alloc_qty?.trim() ? int('alloc_qty', 1) : null;
      if (before.n || !sku) return null;
      return { orderNo: r.order_no!.trim(), customerRef: r.customer_ref?.trim() || '', clientId, lineNo, skuId: sku.id, quantity: qty, status, priority: r.priority?.trim() ? Number(r.priority) : 3, authorizedAt: auth, dispatchDeadline: dl, pickStartAt: pk, allocLoc, allocQty };
    }
    case 'COUNTS': {
      const sku = resolveSku('WMS');
      checkUom(sku);
      const q = int('observed_qty', 0);
      const t = time('counted_at');
      const locationId = loc('location_code', true);
      const sys = r.system_qty_at_count?.trim() ? int('system_qty_at_count', 0) : null;
      if (before.n || !sku) return null;
      return { skuId: sku.id, locationId, observedQty: q * sku.factor, countedAt: t, countType: r.count_type?.trim() || 'IMPORTED', systemQty: sys };
    }
    case 'MONTHLY_METRICS': {
      if (!/^\d{4}-\d{2}$/.test(r.month!.trim())) fail('month', 'BAD_MONTH', 'month must be YYYY-MM');
      const st = r.cause_status!.trim();
      if (!['CONFIRMED', 'SUSPECTED', 'UNKNOWN'].includes(st)) fail('cause_status', 'BAD_STATUS', 'cause_status must be CONFIRMED, SUSPECTED or UNKNOWN');
      const over = int('oversold_lines', 0);
      const adj = int('adjustment_count', 0);
      let gross: bigint | null = null;
      const g = r.adjustment_gross_sar?.trim();
      if (g) {
        if (!/^\d+(\.\d{1,2})?$/.test(g)) fail('adjustment_gross_sar', 'BAD_MONEY', 'Amount must be SAR with up to 2 decimals');
        else {
          const [a, b = ''] = g.split('.');
          gross = BigInt(a!) * 100n + BigInt((b + '00').slice(0, 2)); // exact decimal -> halalas
        }
      }
      if (before.n) return null;
      return { month: r.month!.trim(), rootCause: r.root_cause!.trim().slice(0, 40), causeStatus: st, oversoldLines: over, adjustmentCount: adj, gross };
    }
  }
}

export async function analyseImport(actor: Actor, kind: ImportKind, fileName: string, text: string) {
  if (Buffer.byteLength(text) > MAX_IMPORT_BYTES) throw new AppError('FILE_TOO_LARGE', `Files are limited to ${MAX_IMPORT_BYTES / 1024 / 1024} MB`, 413);
  const checksum = createHash('sha256').update(text).digest('hex');
  const parsed = parseCsv(text, MAX_IMPORT_ROWS);
  if (parsed.truncated) throw new AppError('TOO_MANY_ROWS', `Files are limited to ${MAX_IMPORT_ROWS.toLocaleString()} rows`, 413);
  const tpl = TEMPLATES[kind];
  const missingColumns = tpl.required.filter((c) => !parsed.header.includes(c));
  const unknownColumns = parsed.header.filter((c) => !tpl.columns.includes(c));
  const dup = await db.importBatch.findFirst({ where: { tenantId: actor.tenantId, kind, checksum, status: { not: 'DUPLICATE' } }, select: { id: true } });
  const errors: RowError[] = [];
  const accepted: Normalised[] = [];
  let cutoff: Date | null = null;
  if (!missingColumns.length) {
    const c = await loadCtx(actor.tenantId);
    parsed.rows.forEach((cells, i) => {
      const raw: Record<string, string> = {};
      parsed.header.forEach((h, j) => (raw[h] = cells[j] ?? ''));
      const rowErrs: RowError[] = [];
      const n = validateRow(kind, raw, c, (field, code, message) => rowErrs.push({ rowNumber: i + 2, field, code, message, raw }));
      if (n && (kind === 'ERP_SNAPSHOT' || kind === 'WMS_SNAPSHOT')) {
        const co = n.cutoffAt as Date;
        if (!cutoff) cutoff = co;
        else if (co.getTime() !== cutoff.getTime()) rowErrs.push({ rowNumber: i + 2, field: 'cutoff_at', code: 'CUTOFF_INCONSISTENT', message: 'All rows in a snapshot must share one cutoff', raw });
        if (co.getTime() > actor.now.getTime() + 5 * 60_000) rowErrs.push({ rowNumber: i + 2, field: 'cutoff_at', code: 'CUTOFF_IN_FUTURE', message: 'Snapshot cutoff is later than the current time', raw });
      }
      if (rowErrs.length) errors.push(...rowErrs);
      else if (n) accepted.push({ ...n, __raw: raw });
    });
  }
  // Duplicate events (same source + ID): identical replay is skipped; different content is a conflict.
  let duplicateEventCount = 0;
  if (kind === 'EVENTS' && accepted.length) {
    const ids = accepted.map((a) => `${a.source}|${a.sourceEventId}`);
    const seen = new Map<string, Normalised>();
    const existing = await db.inventoryEvent.findMany({
      where: { tenantId: actor.tenantId, sourceEventId: { in: accepted.map((a) => a.sourceEventId as string) } },
      select: { source: true, sourceEventId: true, quantity: true, skuId: true, effectiveAt: true },
    });
    const ex = new Map(existing.map((e) => [`${e.source}|${e.sourceEventId}`, e]));
    const keep: Normalised[] = [];
    accepted.forEach((a, idx) => {
      const k = ids[idx]!;
      const prev = ex.get(k) ?? seen.get(k);
      if (prev) {
        const same = prev.quantity === a.quantity && prev.skuId === a.skuId && new Date(prev.effectiveAt as Date).getTime() === (a.effectiveAt as Date).getTime();
        if (same) duplicateEventCount++;
        else errors.push({ rowNumber: -1, field: 'source_event_id', code: 'CONFLICTING_EVENT_ID', message: `Event ${k} already exists with different content`, raw: a.__raw as Record<string, string> });
        return;
      }
      seen.set(k, a);
      keep.push(a);
    });
    accepted.splice(0, accepted.length, ...keep);
  }
  const errorCodes: Record<string, number> = {};
  for (const e of errors) errorCodes[e.code] = (errorCodes[e.code] ?? 0) + 1;
  const rejectedRows = new Set(errors.map((e) => `${e.rowNumber}|${JSON.stringify(e.raw)}`)).size;
  const preview: ImportPreview = {
    kind,
    fileName: fileName.slice(0, 120),
    checksum,
    header: parsed.header,
    missingColumns,
    unknownColumns,
    rowCount: parsed.rows.length,
    acceptedCount: accepted.length,
    rejectedCount: missingColumns.length ? parsed.rows.length : rejectedRows,
    duplicateEventCount,
    cutoffAt: cutoff ? (cutoff as Date).toISOString() : null,
    duplicateOfBatchId: dup?.id ?? null,
    sample: accepted.slice(0, 15).map(({ __raw, ...rest }) => Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : typeof v === 'bigint' ? v.toString() : (v as string | number | null)]))),
    errors: errors.slice(0, 200),
    errorCodes,
  };
  return { preview, accepted, errors };
}

export async function commitImport(actor: Actor, kind: ImportKind, fileName: string, text: string) {
  const { preview, accepted, errors } = await analyseImport(actor, kind, fileName, text);
  if (preview.missingColumns.length) throw new AppError('MISSING_COLUMNS', `Missing required columns: ${preview.missingColumns.join(', ')}`, 422);
  if (!actor.siteId) throw new AppError('NO_SITE', 'Your membership has no site', 403);
  const siteId = actor.siteId;
  return db.$transaction(
    async (tx) => {
      if (preview.duplicateOfBatchId) {
        const b = await tx.importBatch.create({
          data: { tenantId: actor.tenantId, siteId, kind, fileName: preview.fileName, checksum: preview.checksum, status: 'DUPLICATE', rowCount: preview.rowCount, acceptedCount: 0, rejectedCount: 0, duplicateOfId: preview.duplicateOfBatchId, createdById: actor.userId, cutoffAt: preview.cutoffAt ? new Date(preview.cutoffAt) : null },
        });
        await audit(tx, actor, { entity: 'ImportBatch', entityId: b.id, action: 'IMPORT_DUPLICATE_IGNORED', next: { duplicateOf: preview.duplicateOfBatchId }, correlationId: actor.correlationId });
        return { batchId: b.id, status: 'DUPLICATE' as const, preview };
      }
      const status = accepted.length === 0 ? 'REJECTED' : errors.length ? 'PARTIAL' : 'ACCEPTED';
      const batch = await tx.importBatch.create({
        data: { tenantId: actor.tenantId, siteId, kind, fileName: preview.fileName, checksum: preview.checksum, status, rowCount: preview.rowCount, acceptedCount: accepted.length, rejectedCount: preview.rejectedCount, createdById: actor.userId, cutoffAt: preview.cutoffAt ? new Date(preview.cutoffAt) : null },
      });
      if (errors.length)
        await tx.importRowError.createMany({ data: errors.slice(0, 5000).map((e) => ({ batchId: batch.id, rowNumber: e.rowNumber, field: e.field, code: e.code, message: e.message, raw: e.raw })) });
      const raw = (a: Normalised) => a.__raw as Prisma.InputJsonValue;
      if (kind === 'ERP_SNAPSHOT' || kind === 'WMS_SNAPSHOT') {
        await tx.snapshotRow.createMany({
          data: accepted.map((a) => ({ tenantId: actor.tenantId, batchId: batch.id, source: kind === 'ERP_SNAPSHOT' ? 'ERP' : 'WMS', skuId: a.skuId as string, clientId: a.clientId as string, locationId: a.locationId as string | null, status: a.status as StockStatus, rawStatus: a.rawStatus as string, quantity: a.quantity as number, raw: raw(a) })),
        });
      } else if (kind === 'EVENTS') {
        for (let i = 0; i < accepted.length; i += 2000)
          await tx.inventoryEvent.createMany({
            data: accepted.slice(i, i + 2000).map((a) => ({ tenantId: actor.tenantId, batchId: batch.id, source: a.source as Source, sourceEventId: a.sourceEventId as string, businessRef: a.businessRef as string | null, type: a.type as never, skuId: a.skuId as string, locationId: a.locationId as string | null, quantity: a.quantity as number, effectiveAt: a.effectiveAt as Date, recordedAt: a.recordedAt as Date, reversalOfSourceEventId: a.reversalOf as string | null, raw: raw(a) })),
            skipDuplicates: true,
          });
      } else if (kind === 'COUNTS') {
        await tx.physicalCount.createMany({
          data: accepted.map((a) => ({ tenantId: actor.tenantId, skuId: a.skuId as string, locationId: a.locationId as string, observedQty: a.observedQty as number, systemQtyAtCount: a.systemQty as number | null, countType: a.countType as string, countedAt: a.countedAt as Date, importBatchId: batch.id, blind: false })),
        });
      } else if (kind === 'MONTHLY_METRICS') {
        for (const a of accepted)
          await tx.monthlyMetric.upsert({
            where: { tenantId_month_rootCause_causeStatus: { tenantId: actor.tenantId, month: a.month as string, rootCause: a.rootCause as string, causeStatus: a.causeStatus as never } },
            create: { tenantId: actor.tenantId, month: a.month as string, rootCause: a.rootCause as string, causeStatus: a.causeStatus as never, oversoldLines: a.oversoldLines as number, adjustmentCount: a.adjustmentCount as number, adjustmentGrossHalalas: a.gross as bigint | null, batchId: batch.id },
            update: { oversoldLines: a.oversoldLines as number, adjustmentCount: a.adjustmentCount as number, adjustmentGrossHalalas: a.gross as bigint | null, batchId: batch.id },
          });
      } else if (kind === 'ORDERS') {
        const byOrder = new Map<string, Normalised[]>();
        for (const a of accepted) byOrder.set(a.orderNo as string, [...(byOrder.get(a.orderNo as string) ?? []), a]);
        const existing = new Set((await tx.order.findMany({ where: { tenantId: actor.tenantId, orderNo: { in: [...byOrder.keys()] } }, select: { orderNo: true } })).map((o) => o.orderNo));
        for (const [orderNo, rows] of byOrder) {
          if (existing.has(orderNo)) continue; // existing orders are never silently changed by re-import
          const f = rows[0]!;
          const lines = new Map<number, Normalised[]>();
          for (const r of rows) lines.set(r.lineNo as number, [...(lines.get(r.lineNo as number) ?? []), r]);
          const lineStatuses = [...lines.values()].map((ls) => ls[0]!.status as string);
          const orderStatus = lineStatuses.every((s) => s === 'CANCELLED') ? 'CANCELLED' : lineStatuses.every((s) => s === 'SHIPPED') ? 'SHIPPED' : (lineStatuses.find((s) => s !== 'CANCELLED') ?? 'OPEN');
          const order = await tx.order.create({
            data: { tenantId: actor.tenantId, clientId: f.clientId as string, orderNo, customerRef: (rows.find((r) => r.customerRef)?.customerRef as string) ?? '', status: orderStatus as never, priority: f.priority as number, authorizedAt: f.authorizedAt as Date, dispatchDeadline: f.dispatchDeadline as Date, pickStartAt: f.pickStartAt as Date },
          });
          for (const [lineNo, ls] of lines) {
            const l0 = ls[0]!;
            const line = await tx.orderLine.create({ data: { tenantId: actor.tenantId, orderId: order.id, lineNo, skuId: l0.skuId as string, quantity: l0.quantity as number, status: l0.status as never } });
            const allocs = ls.filter((x) => x.allocLoc && x.allocQty);
            const total = allocs.reduce((s, x) => s + (x.allocQty as number), 0);
            if (total > (l0.quantity as number)) throw new AppError('ALLOCATION_EXCEEDS_LINE', `Order ${orderNo} line ${lineNo}: allocations exceed quantity`, 422);
            if (allocs.length && l0.status !== 'CANCELLED')
              await tx.allocation.createMany({ data: allocs.map((x) => ({ tenantId: actor.tenantId, orderLineId: line.id, skuId: l0.skuId as string, locationId: x.allocLoc as string, quantity: x.allocQty as number })) });
          }
        }
      }
      await audit(tx, actor, { entity: 'ImportBatch', entityId: batch.id, action: 'IMPORT_COMMITTED', next: { kind, status, accepted: accepted.length, rejected: preview.rejectedCount, checksum: preview.checksum }, correlationId: actor.correlationId });
      return { batchId: batch.id, status, preview };
    },
    { timeout: 120_000 },
  );
}
