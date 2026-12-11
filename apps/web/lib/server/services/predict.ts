import fs from 'node:fs';
import path from 'node:path';
import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { audit } from '../audit';
import type { Actor } from '../actor';
import { callIntelligence, zPredictResponse } from '../intelligence';
import { latestRun } from './recon';
import { forbidden } from '../errors';

export const FEATURE_CONTRACT = 'talafi-features-v1';
const MODELS_DIR = path.resolve(process.cwd(), '..', '..', 'services', 'intelligence', 'models');
const POSTABLE = new Set(['RECEIPT', 'PICK', 'DAMAGE', 'ADJUSTMENT', 'RETURN']);
const minutes = (d: Date) => d.getTime() / 60_000;

/** Register trained model artifacts (metadata only) from the local intelligence service build. */
export async function syncModelRegistry() {
  if (!fs.existsSync(MODELS_DIR)) return 0;
  let n = 0;
  for (const v of fs.readdirSync(MODELS_DIR)) {
    const mf = path.join(MODELS_DIR, v, 'manifest.json');
    if (!fs.existsSync(mf)) continue;
    const manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
    const metrics = JSON.parse(fs.readFileSync(path.join(MODELS_DIR, v, 'metrics.json'), 'utf8'));
    const card = fs.existsSync(path.join(MODELS_DIR, v, 'model_card.md')) ? fs.readFileSync(path.join(MODELS_DIR, v, 'model_card.md'), 'utf8') : '';
    await db.modelVersion.upsert({
      where: { version: manifest.version },
      create: { name: manifest.name, version: manifest.version, algorithm: manifest.selected_algorithm, checksum: manifest.checksums['metrics.json'], trainedAt: new Date(manifest.trained_at), dataMode: manifest.data_mode, metrics, card: { manifest, markdown: card }, isActive: true },
      update: { algorithm: manifest.selected_algorithm, metrics, card: { manifest, markdown: card }, trainedAt: new Date(manifest.trained_at), isActive: true },
    });
    n++;
  }
  return n;
}

export async function buildHistories(tenantId: string, now: Date) {
  const run = await latestRun(tenantId);
  if (!run?.wmsBatchId) return { positions: [], histories: [] };
  const [wms, rows, skus, locs, events, counts, lines] = await Promise.all([
    db.snapshotRow.findMany({ where: { tenantId, batchId: run.wmsBatchId, status: 'SELLABLE' } }),
    db.reconciliationRow.findMany({ where: { tenantId, runId: run.id, status: 'SELLABLE' } }),
    db.sku.findMany({ where: { tenantId } }),
    db.location.findMany({ where: { tenantId } }),
    db.inventoryEvent.findMany({ where: { tenantId, effectiveAt: { lt: now } }, orderBy: { effectiveAt: 'asc' } }),
    db.physicalCount.findMany({ where: { tenantId, countedAt: { lt: now } } }),
    db.orderLine.findMany({ where: { tenantId, status: { notIn: ['SHIPPED', 'CANCELLED'] }, order: { pickStartAt: { gte: now, lte: new Date(now.getTime() + 48 * 3600_000) } } }, include: { allocations: true } }),
  ]);
  const sku = new Map(skus.map((s) => [s.id, s]));
  const loc = new Map(locs.map((l) => [l.id, l]));
  const row = new Map(rows.map((r) => [r.skuId, r]));
  const erpPost = new Map<string, Date>();
  for (const e of events) if (e.source === 'ERP' && e.businessRef && e.recordedAt <= now && !erpPost.has(e.businessRef)) erpPost.set(e.businessRef, e.recordedAt);
  const posCount = new Map<string, number>();
  for (const w of wms) posCount.set(w.skuId, (posCount.get(w.skuId) ?? 0) + 1);
  const positions: { skuId: string; locationId: string }[] = [];
  const histories = wms.filter((w) => w.locationId).map((w) => {
    const l = loc.get(w.locationId!)!;
    const s = sku.get(w.skuId)!;
    const r = row.get(w.skuId);
    positions.push({ skuId: w.skuId, locationId: w.locationId! });
    const ev = events.filter((e) => e.source === 'WMS' && e.skuId === w.skuId && e.locationId === w.locationId).slice(-400);
    const skuEv30 = events.filter((e) => e.source === 'WMS' && e.skuId === w.skuId && POSTABLE.has(e.type) && e.effectiveAt >= new Date(now.getTime() - 30 * 86400_000));
    const cnt = counts.filter((c) => c.skuId === w.skuId);
    return {
      as_of: minutes(now),
      level: Math.min(10, l.level),
      safety_class: l.safetyClass,
      zone_kind: l.zone === 'B' || (l.zone === 'M' && l.level > 0) ? 'BULK' : 'PICK',
      abc_class: s.abcClass,
      recorded_qty: w.quantity,
      erp_sku_qty: r && r.classification !== 'NON_COMPARABLE' ? r.erpQty : null,
      wms_sku_qty: r && r.classification !== 'NON_COMPARABLE' ? r.wmsQty : null,
      sku_positions: posCount.get(w.skuId) ?? 1,
      upcoming_demand_48h: lines.filter((ln) => ln.skuId === w.skuId).reduce((a, ln) => a + ln.allocations.filter((x) => x.locationId === w.locationId).reduce((b, x) => b + x.quantity, 0), 0),
      events: ev.map((e) => {
        const posted = e.businessRef ? erpPost.get(e.businessRef) : undefined;
        return {
          t: minutes(e.effectiveAt),
          type: e.type === 'MOVE' ? (e.quantity >= 0 ? 'MOVE_IN' : 'MOVE_OUT') : e.type,
          qty: e.quantity,
          posted_lag_mins: POSTABLE.has(e.type) && posted ? Math.max(0, minutes(posted) - minutes(e.effectiveAt)) : null,
        };
      }),
      counts: cnt.filter((c) => c.locationId === w.locationId).map((c) => ({ t: minutes(c.countedAt), discrepant: c.systemQtyAtCount === null ? null : c.observedQty !== c.systemQtyAtCount })),
      sku_counts: cnt.filter((c) => c.locationId !== w.locationId).map((c) => ({ t: minutes(c.countedAt), discrepant: c.systemQtyAtCount === null ? null : c.observedQty !== c.systemQtyAtCount })),
      sku_unposted_events: skuEv30.filter((e) => !e.businessRef || !erpPost.has(e.businessRef)).length,
    };
  });
  return { positions, histories };
}

export async function refreshPredictions(actor: Actor) {
  const { positions, histories } = await buildHistories(actor.tenantId, actor.now);
  if (!histories.length) throw new Error('NO_POSITIONS');
  const res = await callIntelligence('/v1/predict', { featureContract: FEATURE_CONTRACT, histories }, zPredictResponse, { timeoutMs: 20_000, retries: 1 });
  if (res.predictions.length !== positions.length) throw new Error('CONTRACT_VIOLATION');
  const order = res.predictions.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score);
  const rank = new Map(order.map((o, r) => [o.i, r + 1]));
  await db.$transaction(async (tx) => {
    await tx.prediction.createMany({
      data: res.predictions.map((p, i) => ({
        tenantId: actor.tenantId,
        modelVersion: res.modelVersion,
        skuId: positions[i]!.skuId,
        locationId: positions[i]!.locationId,
        asOf: actor.now,
        score: p.score,
        calibrated: res.calibrated,
        rank: rank.get(i)!,
        features: p.features as Prisma.InputJsonValue,
        explanation: { ...p.explanation, ruleScore: p.rule_score } as Prisma.InputJsonValue,
        dataQuality: p.data_quality as Prisma.InputJsonValue,
      })),
    });
    await audit(tx, actor, { entity: 'Prediction', entityId: res.modelVersion, action: 'PREDICTIONS_REFRESHED', next: { count: positions.length, asOf: actor.now.toISOString() }, correlationId: actor.correlationId });
  });
  return { count: positions.length, modelVersion: res.modelVersion };
}

export async function latestPredictions(tenantId: string) {
  const last = await db.prediction.findFirst({ where: { tenantId }, orderBy: { createdAt: 'desc' }, select: { asOf: true, modelVersion: true, createdAt: true } });
  if (!last) return { asOf: null, modelVersion: null, rows: [] };
  const rows = await db.prediction.findMany({ where: { tenantId, asOf: last.asOf, modelVersion: last.modelVersion }, orderBy: { rank: 'asc' } });
  return { asOf: last.asOf, modelVersion: last.modelVersion, rows };
}

/** Read model for the risk ranking page: persisted predictions only (never computed on the page). */
export async function predictView(actor: Actor) {
  if (!['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(actor.role)) throw forbidden();
  const [latest, model] = await Promise.all([latestPredictions(actor.tenantId), db.modelVersion.findFirst({ where: { isActive: true }, orderBy: { trainedAt: 'desc' } })]);
  const [skus, locs] = await Promise.all([
    db.sku.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, name: true, nameAr: true } }),
    db.location.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, code: true, zone: true, safetyClass: true } }),
  ]);
  const sku = new Map(skus.map((s) => [s.id, s]));
  const loc = new Map(locs.map((l) => [l.id, l]));
  // Observed difference rate in the held-out test for the score's calibration band (honest read of a score).
  const table = ((model?.metrics as { test?: { calibration_table?: { bin: string; n: number; observed: number }[] } } | undefined)?.test?.calibration_table) ?? [];
  const bandFor = (score: number) => {
    const b = table.find((x) => { const [lo, hi] = x.bin.split('-').map(Number) as [number, number]; return score >= lo && (score < hi || (hi === 1 && score <= 1)); });
    return b ? { bin: b.bin, n: b.n, observed: b.observed } : null;
  };
  return {
    asOf: latest.asOf?.toISOString() ?? null,
    modelVersion: latest.modelVersion,
    rows: latest.rows.map((r) => {
      const ex = r.explanation as { top?: { feature: string; value: number; contribution_log_odds: number }[]; ruleScore?: number };
      return {
        id: r.id,
        rank: r.rank,
        score: r.score,
        calibrated: r.calibrated,
        ruleScore: typeof ex.ruleScore === 'number' ? ex.ruleScore : null,
        skuCode: sku.get(r.skuId)?.code ?? '',
        skuName: sku.get(r.skuId)?.name ?? '',
        skuNameAr: sku.get(r.skuId)?.nameAr ?? '',
        locationCode: loc.get(r.locationId)?.code ?? '',
        zone: loc.get(r.locationId)?.zone ?? '',
        // Only features that are present push a score: a zero count adding log-odds is the model's baseline, not a reason.
        drivers: (ex.top ?? []).filter((d) => d.contribution_log_odds > 0 && d.value !== 0).slice(0, 3).map((d) => ({ feature: d.feature, value: d.value })),
        issues: ((r.dataQuality as { issues?: string[] } | null)?.issues ?? []).filter((i) => i !== 'POST_CUTOFF_RECORDS_IGNORED'),
        band: bandFor(r.score),
      };
    }),
    model: model && { version: model.version, algorithm: model.algorithm, trainedAt: model.trainedAt.toISOString(), dataMode: model.dataMode, metrics: model.metrics as Record<string, unknown> },
  };
}
export type PredictView = Awaited<ReturnType<typeof predictView>>;
