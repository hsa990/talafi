/**
 * Seed / reset the isolated synthetic demo tenant. Only rows of the demo tenant are deleted.
 * Data enters through the real import + reconciliation services (same code paths as the UI).
 * Used by scripts/seed.ts (CLI) and POST /api/v1/demo/reset (hosted demo, token-protected).
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Role } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { parseCsv } from '@/lib/domain/csv';
import { db } from '@/lib/server/db';
import { commitImport } from '@/lib/server/services/imports';
import { runReconciliation } from '@/lib/server/services/recon';
import { createFieldReport } from '@/lib/server/services/field';
import { syncModelRegistry, refreshPredictions } from '@/lib/server/services/predict';
import { loadSavedLabRun } from '@/lib/server/services/lab';

// Same convention as the saved lab run: the repo root is two levels above the web app's working directory
// (locally and in the Netlify function bundle, where next.config traces these files in).
const FIX = path.resolve(process.cwd(), '..', '..', 'fixtures', 'demo');
const SCENARIO = 'case-brief-A-H';
const DEMO_NOW = new Date('2026-12-11T05:00:00Z');

const TENANT_TABLES = [
  'agentStep', 'agentRun', 'auditEvent', 'prediction', 'simulationRun', 'verificationPlan', 'countTask', 'fieldReport', 'staffShift', 'correctionProposal', 'caseAction', 'rootCauseHypothesis',
  'exceptionCase', 'reconciliationRow', 'reconciliationRun', 'physicalCount', 'dispatchOutcome', 'orderDecision', 'allocation', 'orderLine', 'order', 'inventoryEvent',
  'snapshotRow', 'monthlyMetric', 'importBatch', 'inventoryStatusMapping', 'skuAlias', 'sku', 'location',
] as const;

async function resetDemo(log: (s: string) => void) {
  const demos = await db.tenant.findMany({ where: { isDemo: true, scenario: SCENARIO } });
  for (const t of demos) {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL talafi.allow_audit_purge = 'on'`);
      for (const table of TENANT_TABLES) {
        await (tx as any)[table].deleteMany({ where: { tenantId: t.id } });
      }
      const users = await tx.membership.findMany({ where: { tenantId: t.id }, select: { userId: true } });
      await tx.tenant.delete({ where: { id: t.id } }); // cascades site/client/membership
      await tx.user.deleteMany({ where: { id: { in: users.map((u) => u.userId) }, isDemo: true } });
    }, { timeout: 120_000 });
    log(`[seed] removed demo tenant ${t.id}`);
  }
}

function csv(name: string) {
  const p = parseCsv(fs.readFileSync(path.join(FIX, name), 'utf8'));
  return p.rows.map((r) => Object.fromEntries(p.header.map((h, i) => [h, r[i] ?? ''])));
}

export type SeedResult = { created: boolean; password?: string; people?: [string, Role][] };

/** Create (or with reset: delete and recreate) the isolated synthetic demo tenant. Touches no other tenant. */
export async function seedDemo(opts: { reset: boolean; log?: (s: string) => void }): Promise<SeedResult> {
  const log = opts.log ?? ((s: string) => console.log(s));
  const exists = await db.tenant.findFirst({ where: { isDemo: true, scenario: SCENARIO } });
  if (exists && !opts.reset) {
    log('[seed] demo tenant exists; use npm run demo:reset to recreate');
    return { created: false };
  }
  await resetDemo(log);
  const tenant = await db.tenant.create({ data: { name: 'Synthetic demo — DC 407', isDemo: true, scenario: SCENARIO, demoNow: DEMO_NOW } });
  const site = await db.site.create({ data: { tenantId: tenant.id, code: 'DC-407', name: 'DC 407 · KAEC (synthetic)', nameAr: 'مركز التوزيع 407 · مدينة الملك عبدالله الاقتصادية (تجريبي)', timezone: 'Asia/Riyadh' } });
  const client = await db.client.create({ data: { tenantId: tenant.id, code: 'CLT-A', name: 'Client A — home furnishings (synthetic)', nameAr: 'العميل أ — أثاث منزلي (تجريبي)' } });

  const maps: [string, string, string, boolean][] = [
    ['ERP', 'UNRESTRICTED', 'SELLABLE', false], ['ERP', 'RESERVED', 'RESERVED', false], ['ERP', 'BLOCKED', 'QUARANTINE', false], ['ERP', 'QI', 'QUARANTINE', false],
    ['WMS', 'AVAILABLE', 'SELLABLE', false], ['WMS', 'ALLOCATED', 'RESERVED', false], ['WMS', 'DAMAGED', 'DAMAGED', false], ['WMS', 'QUARANTINE', 'QUARANTINE', false], ['WMS', 'STAGED', 'STAGED', false], ['WMS', 'PICKED', 'PICKED', false],
  ];
  await db.inventoryStatusMapping.createMany({ data: maps.map(([source, rawStatus, status, net]) => ({ tenantId: tenant.id, source: source as never, rawStatus, status: status as never, netOfReservations: net })) });
  await db.sku.createMany({
    data: csv('skus.csv').map((r) => ({
      tenantId: tenant.id, clientId: client.id, code: r.sku_code!, name: r.name_en!, nameAr: r.name_ar!, category: r.category_en!, baseUom: r.base_uom!, abcClass: r.abc_class!,
      unitCostHalalas: r.unit_cost_sar ? Math.round(Number(r.unit_cost_sar) * 100) : null,
    })),
  });
  await db.location.createMany({
    data: csv('locations.csv').map((r) => ({
      tenantId: tenant.id, siteId: site.id, code: r.location_code!, zone: r.zone!, aisle: r.aisle!, level: Number(r.level), safetyClass: r.safety_class as never, travelMins: Number(r.travel_mins),
      accessFromMin: r.access_from_min ? Number(r.access_from_min) : null, accessToMin: r.access_to_min ? Number(r.access_to_min) : null, requiredQualification: r.required_qualification || null,
    })),
  });

  const password = randomBytes(9).toString('base64url');
  const pwHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const people: [string, string, string, Role, string[]][] = [
    ['manager', 'Faisal Al-Qahtani', 'فيصل القحطاني', 'OPS_MANAGER', []],
    ['controller', 'Noura Al-Harbi', 'نورة الحربي', 'INVENTORY_CONTROLLER', []],
    ['supervisor', 'Khalid Al-Otaibi', 'خالد العتيبي', 'SUPERVISOR', []],
    ['operator', 'Omar Al-Zahrani', 'عمر الزهراني', 'FLOOR_OPERATOR', ['REACH_TRUCK']],
    ['operator2', 'Saeed Al-Ghamdi', 'سعيد الغامدي', 'FLOOR_OPERATOR', []],
    ['client', 'Client A viewer', 'مستعرض العميل أ', 'CLIENT_VIEWER', []],
    ['admin', 'Lina Al-Mutairi', 'لينا المطيري', 'TENANT_ADMIN', []],
  ];
  const users: Record<string, { id: string; membershipId: string; role: Role }> = {};
  for (const [key, name, nameAr, role, quals] of people) {
    const u = await db.user.create({ data: { email: `${key}@demo.talafi.local`, name, nameAr, passwordHash: pwHash, isDemo: true, qualifications: quals } });
    const m = await db.membership.create({ data: { userId: u.id, tenantId: tenant.id, siteId: site.id, clientId: role === 'CLIENT_VIEWER' ? client.id : null, role } });
    users[key] = { id: u.id, membershipId: m.id, role };
  }
  const shiftStart = DEMO_NOW;
  const shiftEnd = new Date(DEMO_NOW.getTime() + 8 * 3600_000);
  await db.staffShift.createMany({ data: ['operator', 'operator2'].map((k) => ({ tenantId: tenant.id, userId: users[k]!.id, shiftStart, shiftEnd, countMinutes: 90 })) });

  const actor = (k: string, now = DEMO_NOW) => ({ tenantId: tenant.id, userId: users[k]!.id, role: users[k]!.role, siteId: site.id, clientId: null, now, correlationId: randomUUID() });
  const ctrl = actor('controller', new Date('2026-12-10T21:30:00Z'));
  for (const [kind, file] of [
    ['ERP_SNAPSHOT', 'erp_snapshot_2026-12-10.csv'], ['WMS_SNAPSHOT', 'wms_snapshot_2026-12-10.csv'], ['EVENTS', 'events_2026-12-10.csv'],
    ['COUNTS', 'counts_history.csv'], ['ORDERS', 'orders_2026-12-11.csv'], ['MONTHLY_METRICS', 'monthly_metrics.csv'],
  ] as const) {
    const r = await commitImport(ctrl, kind, file, fs.readFileSync(path.join(FIX, file), 'utf8'));
    log(`[seed] import ${kind}: ${r.status} accepted=${r.preview.acceptedCount} rejected=${r.preview.rejectedCount}`);
  }
  const run = await runReconciliation(ctrl);
  log(`[seed] reconciliation run ${run.runId} cases opened=${'casesOpened' in run ? run.casesOpened : 0}`);

  // Scenario H: field evidence already in flight this morning.
  const sku90 = await db.sku.findFirstOrThrow({ where: { tenantId: tenant.id, code: 'SKU-70090' } });
  const loc90 = await db.location.findFirstOrThrow({ where: { tenantId: tenant.id, code: 'M-12-01' } });
  await createFieldReport(actor('operator2', new Date('2026-12-11T04:40:00Z')), { kind: 'RETURN', skuId: sku90.id, locationId: loc90.id, quantity: 1, reason: 'Customer return, box unopened', safeToHandle: true, idempotencyKey: 'seed-ret-1' });
  await createFieldReport(actor('operator2', new Date('2026-12-11T04:45:00Z')), { kind: 'DAMAGE', skuId: sku90.id, locationId: loc90.id, quantity: 1, reason: 'Outer carton torn at the pick face', safeToHandle: true, idempotencyKey: 'seed-dmg-1' });

  await syncModelRegistry();
  const pr = await refreshPredictions(actor('controller')).catch((e: Error) => ({ error: e.message }));
  log(`[seed] predictions: ${'error' in pr ? `unavailable (${pr.error})` : `${pr.count} positions scored with ${pr.modelVersion}`}`);
  const saved = await loadSavedLabRun(tenant.id).then((r) => ({ ok: true as const, id: r.id }), (e: Error) => ({ ok: false as const, msg: e.message }));
  log(`[seed] saved lab run: ${saved.ok ? saved.id : `not loaded (${saved.msg})`}`);

  log('[seed] demo ready.');
  return { created: true, password, people: people.map((p) => [p[0], p[3]]) };
}
