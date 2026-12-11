/**
 * Seed / reset the isolated synthetic demo tenant. Only rows of the demo tenant are deleted.
 * Data enters through the real import + reconciliation services (same code paths as the UI).
 *   npm run seed          create demo tenant if missing
 *   npm run demo:reset    delete and recreate the demo tenant only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaClient, type Role } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { parseCsv } from '../lib/domain/csv';

const db = new PrismaClient();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIX = path.join(ROOT, 'fixtures', 'demo');
const SCENARIO = 'case-brief-A-H';
const DEMO_NOW = new Date('2026-12-11T05:00:00Z');

const TENANT_TABLES = [
  'agentStep', 'agentRun', 'auditEvent', 'prediction', 'simulationRun', 'verificationPlan', 'countTask', 'fieldReport', 'staffShift', 'correctionProposal', 'caseAction', 'rootCauseHypothesis',
  'exceptionCase', 'reconciliationRow', 'reconciliationRun', 'physicalCount', 'dispatchOutcome', 'orderDecision', 'allocation', 'orderLine', 'order', 'inventoryEvent',
  'snapshotRow', 'monthlyMetric', 'importBatch', 'inventoryStatusMapping', 'skuAlias', 'sku', 'location',
] as const;

async function resetDemo() {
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
    console.log(`[seed] removed demo tenant ${t.id}`);
  }
}

function csv(name: string) {
  const p = parseCsv(fs.readFileSync(path.join(FIX, name), 'utf8'));
  return p.rows.map((r) => Object.fromEntries(p.header.map((h, i) => [h, r[i] ?? ''])));
}

async function main() {
  const reset = process.argv.includes('--reset');
  const exists = await db.tenant.findFirst({ where: { isDemo: true, scenario: SCENARIO } });
  if (exists && !reset) {
    console.log('[seed] demo tenant exists; use npm run demo:reset to recreate');
    return;
  }
  await resetDemo();
  // Services are imported lazily so env is loaded first.
  const { commitImport } = await import('../lib/server/services/imports');
  const { runReconciliation } = await import('../lib/server/services/recon');
  const { createFieldReport } = await import('../lib/server/services/field');
  const { syncModelRegistry, refreshPredictions } = await import('../lib/server/services/predict');
  const { loadSavedLabRun } = await import('../lib/server/services/lab');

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
    console.log(`[seed] import ${kind}: ${r.status} accepted=${r.preview.acceptedCount} rejected=${r.preview.rejectedCount}`);
  }
  const run = await runReconciliation(ctrl);
  console.log(`[seed] reconciliation run ${run.runId} cases opened=${'casesOpened' in run ? run.casesOpened : 0}`);

  // Scenario H: field evidence already in flight this morning.
  const sku90 = await db.sku.findFirstOrThrow({ where: { tenantId: tenant.id, code: 'SKU-70090' } });
  const loc90 = await db.location.findFirstOrThrow({ where: { tenantId: tenant.id, code: 'M-12-01' } });
  await createFieldReport(actor('operator2', new Date('2026-12-11T04:40:00Z')), { kind: 'RETURN', skuId: sku90.id, locationId: loc90.id, quantity: 1, reason: 'CUSTOMER_RETURN_UNOPENED', safeToHandle: true, idempotencyKey: 'seed-ret-1' });
  await createFieldReport(actor('operator2', new Date('2026-12-11T04:45:00Z')), { kind: 'DAMAGE', skuId: sku90.id, locationId: loc90.id, quantity: 1, reason: 'TORN_PACKAGING', safeToHandle: true, idempotencyKey: 'seed-dmg-1' });

  await syncModelRegistry();
  const pr = await refreshPredictions(actor('controller')).catch((e: Error) => ({ error: e.message }));
  console.log('[seed] predictions:', 'error' in pr ? `unavailable (${pr.error})` : `${pr.count} positions scored with ${pr.modelVersion}`);
  const saved = await loadSavedLabRun(tenant.id).then((r) => ({ ok: true as const, id: r.id }), (e: Error) => ({ ok: false as const, msg: e.message }));
  console.log('[seed] saved lab run:', saved.ok ? saved.id : `not loaded (${saved.msg})`);

  const credPath = path.join(ROOT, '.data', 'demo-credentials.txt');
  fs.mkdirSync(path.dirname(credPath), { recursive: true });
  fs.writeFileSync(credPath, `Synthetic demo users (local only, regenerated on every reset)\npassword: ${password}\n${people.map((p) => `${p[0]}@demo.talafi.local  ${p[3]}`).join('\n')}\n`, { mode: 0o600 });
  console.log(`[seed] demo ready. Credentials written to .data/demo-credentials.txt (gitignored).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
