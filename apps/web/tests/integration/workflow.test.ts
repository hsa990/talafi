/**
 * End-to-end P0 workflow at the service layer against the seeded synthetic tenant (talafi_test DB),
 * with the intelligence service unreachable: IMPORT → RECONCILE → EXPOSURE → PLAN → APPROVE →
 * BLIND COUNT → INVESTIGATE → PROPOSE → APPROVE (segregated) → EXPORT → SOURCE ACK → REVERIFY → CLOSE.
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Role } from '@prisma/client';
import { db } from '@/lib/server/db';
import type { Actor } from '@/lib/server/actor';
import { getExposure } from '@/lib/server/services/exposure';
import { createPlan, approvePlan } from '@/lib/server/services/planner';
import { myTasks, startTask, submitCount, decideFieldReport, createFieldReport, deferUnsafe } from '@/lib/server/services/field';
import { listCases, caseDetail, transitionCase, proposeCorrection, exportInstructions, simulateSourceAck, decideOrderLine } from '@/lib/server/services/cases';
import { commitImport } from '@/lib/server/services/imports';
import { latestBatches, runReconciliation } from '@/lib/server/services/recon';
import type { PlanResult } from '@/lib/domain/planner';

const FIX = path.resolve(__dirname, '..', '..', '..', '..', 'fixtures', 'demo');
const T0 = new Date('2026-12-11T05:00:00Z');
let tenantId = '';
let siteId = '';
const U: Record<string, { id: string; role: Role }> = {};
const at = (k: string, mins = 0): Actor => ({ tenantId, userId: U[k]!.id, role: U[k]!.role, siteId, clientId: null, now: new Date(T0.getTime() + mins * 60_000), correlationId: randomUUID() });
const sku = async (code: string) => (await db.sku.findFirstOrThrow({ where: { tenantId, code } })).id;
const caseFor = async (code: string) => db.exceptionCase.findFirst({ where: { tenantId, skuId: await sku(code) }, orderBy: { openedAt: 'desc' } });
const code = (p: Promise<unknown>) => p.then(() => 'OK', (e: { code?: string }) => e.code ?? String(e));

beforeAll(async () => {
  const t = await db.tenant.findFirstOrThrow({ where: { isDemo: true } });
  tenantId = t.id;
  siteId = (await db.site.findFirstOrThrow({ where: { tenantId } })).id;
  for (const m of await db.membership.findMany({ where: { tenantId }, include: { user: true } })) U[m.user.email.split('@')[0]!] = { id: m.userId, role: m.role };
});
afterAll(() => db.$disconnect());

describe('P0 workflow (intelligence service down)', () => {
  it('seeded exposure matches scenario A and G expectations', async () => {
    const exp = await getExposure(at('manager'));
    const a = exp.rows.filter((r) => r.orderNo.startsWith('SO-1001'));
    expect(a.map((r) => r.state)).toEqual(['READY_VERIFIED', 'READY_VERIFIED', 'CONFIRMED_SHORT']);
    expect(a[2]!.shortQty).toBe(5);
    const g = exp.rows.find((r) => r.orderNo === 'SO-10081')!;
    expect([g.state, g.shortQty]).toEqual(['CONFIRMED_SHORT', 3]);
  });

  it('re-importing the same file is a duplicate batch with no new rows', async () => {
    const before = await db.snapshotRow.count({ where: { tenantId } });
    const r = await commitImport(at('controller'), 'ERP_SNAPSHOT', 'erp_snapshot_2026-12-10.csv', fs.readFileSync(path.join(FIX, 'erp_snapshot_2026-12-10.csv'), 'utf8'));
    expect(r.status).toBe('DUPLICATE');
    expect(await db.snapshotRow.count({ where: { tenantId } })).toBe(before);
  });

  it('a newer export without its pair waits; reconciliation keeps the matching pair and opens no cutoff cases', async () => {
    const ctrl = at('controller', 1);
    const before = await db.exceptionCase.count({ where: { tenantId } });
    await commitImport(ctrl, 'ERP_SNAPSHOT', 'erp_snapshot_2026-12-11.csv', fs.readFileSync(path.join(FIX, 'erp_snapshot_2026-12-11.csv'), 'utf8'));
    const pair = await latestBatches(tenantId);
    expect(pair.paired).toBe(true);
    expect(pair.waiting.map((w) => w.fileName)).toEqual(['erp_snapshot_2026-12-11.csv']);
    expect(pair.erp!.fileName).not.toBe('erp_snapshot_2026-12-11.csv');
    const r = await runReconciliation(ctrl);
    const rows = await db.reconciliationRow.findMany({ where: { runId: r.runId } });
    expect(rows.filter((x) => x.classification === 'NON_COMPARABLE' && JSON.stringify(x.reasons).includes('CUTOFF_MISMATCH'))).toHaveLength(0);
    expect(await db.exceptionCase.count({ where: { tenantId } })).toBe(before);
  });

  it('scenario E: morning source export aligns the pending posting', async () => {
    const ctrl = at('controller', 1);
    for (const [kind, f] of [['EVENTS', 'events_2026-12-11.csv'], ['ERP_SNAPSHOT', 'erp_snapshot_2026-12-11.csv'], ['WMS_SNAPSHOT', 'wms_snapshot_2026-12-11.csv']] as const) {
      await commitImport(ctrl, kind, f, fs.readFileSync(path.join(FIX, f), 'utf8'));
    }
    const { runId } = await runReconciliation(ctrl);
    const r63 = await db.reconciliationRow.findFirstOrThrow({ where: { runId, skuId: await sku('SKU-70063'), status: 'SELLABLE' } });
    const r64 = await db.reconciliationRow.findFirstOrThrow({ where: { runId, skuId: await sku('SKU-70064'), status: 'SELLABLE' } });
    expect(r63.classification).toBe('MATCHED');
    expect(r64.classification).toBe('OVERDUE_POSTING');
  });

  it('scenario C: deterministic plan covers 7 lines in 12 minutes; largest-gap covers fewer (TS fallback)', async () => {
    const p = await createPlan(at('controller'), { policy: 'DETERMINISTIC', budgetMins: 12, zone: 'M' });
    const r = p.result as unknown as PlanResult & { fallback: string; comparison: { largestGap: { coveredLines: number } }; context: { taskMeta: Record<string, { skuCode: string }> } };
    expect(r.fallback).toMatch(/^INTELLIGENCE_UNAVAILABLE/);
    expect(r.coveredLineIds.length).toBe(7);
    expect(r.schedule.map((s) => r.context.taskMeta[s.taskId]!.skuCode).sort()).toEqual(['SKU-70038', 'SKU-70044']);
    expect(r.comparison.largestGap.coveredLines).toBeLessThan(7);
    expect(r.omitted.find((o) => r.context.taskMeta[o.taskId]!.skuCode === 'SKU-70072')?.reason).toBe('SAFETY_INELIGIBLE');
    expect(r.omitted.find((o) => r.context.taskMeta[o.taskId]!.skuCode === 'SKU-70031')?.reason).toBe('NO_ORDER_LINE_BENEFIT');
  });

  it('the largest-gap policy is its fixed greedy rule, never re-optimised', async () => {
    const p = await createPlan(at('controller'), { policy: 'LARGEST_GAP', budgetMins: 12, zone: 'M' });
    const r = p.result as unknown as PlanResult & { fallback: string | null; comparison: { largestGap: { coveredLines: number } }; notes: string[] };
    expect(r.solver).toBe('GREEDY_TS');
    expect(r.fallback).toBeNull();
    expect(r.notes).toContain('BASELINE_LARGEST_KNOWN_GAP');
    expect(r.coveredLineIds.length).toBe(r.comparison.largestGap.coveredLines);
  });

  it('plan approval: controller cannot approve; proposer supervisor cannot approve own plan; another supervisor can', async () => {
    const p = await createPlan(at('controller'), { policy: 'DETERMINISTIC' });
    expect(await code(approvePlan(at('controller'), p.id, null))).toBe('FORBIDDEN');
    const own = await createPlan(at('supervisor'), { policy: 'DETERMINISTIC' });
    expect(await code(approvePlan(at('supervisor'), own.id, null))).toBe('FORBIDDEN');
    const p2 = await createPlan(at('controller'), { policy: 'DETERMINISTIC' });
    const res = await approvePlan(at('supervisor'), p2.id, 'Shift plan reviewed');
    expect(res.tasksCreated).toBeGreaterThan(5);
    // upper-rack task only to the reach-truck qualified operator, inside its window
    const t71 = await db.countTask.findFirstOrThrow({ where: { tenantId, skuId: await sku('SKU-70071') } });
    expect(t71.assignedToId).toBe(U.operator!.id);
    expect(t71.scheduledStartMin).toBeGreaterThanOrEqual(60);
  });

  it('operator task list never exposes expected or recorded quantities', async () => {
    const tasks = [...(await myTasks(at('operator'))), ...(await myTasks(at('operator2')))];
    expect(tasks.length).toBeGreaterThan(0);
    const json = JSON.stringify(tasks);
    for (const banned of ['erpQty', 'wmsQty', 'expected', 'systemQty', 'quantity', 'observedQty', 'delta']) expect(json).not.toContain(banned);
  });

  it('scenario B blind count: safety checks enforced, idempotent, other operator blocked, case opened', async () => {
    const s22 = await sku('SKU-70022');
    const task = await db.countTask.findFirstOrThrow({ where: { tenantId, skuId: s22 } });
    const owner = task.assignedToId === U.operator!.id ? 'operator' : 'operator2';
    const other = owner === 'operator' ? 'operator2' : 'operator';
    await startTask(at(owner, 10), task.id, task.version);
    const v = task.version + 1;
    expect(await code(submitCount(at(other, 12), task.id, { observedQty: 17, uom: 'EA', idempotencyKey: 'k-other', checks: ['PPE_WORN', 'AREA_CLEAR'], version: v }))).toBe('FORBIDDEN');
    expect(await code(submitCount(at(owner, 12), task.id, { observedQty: 17, uom: 'EA', idempotencyKey: 'k-b', checks: ['PPE_WORN'], version: v }))).toBe('SAFETY_CHECKS_INCOMPLETE');
    const r1 = await submitCount(at(owner, 12), task.id, { observedQty: 17, uom: 'EA', idempotencyKey: 'k-b', checks: ['PPE_WORN', 'AREA_CLEAR'], version: v });
    const r2 = await submitCount(at(owner, 12), task.id, { observedQty: 17, uom: 'EA', idempotencyKey: 'k-b', checks: ['PPE_WORN', 'AREA_CLEAR'], version: v });
    expect(r2).toMatchObject({ replayed: true, countId: r1.countId });
    expect(await db.physicalCount.count({ where: { tenantId, taskId: task.id } })).toBe(1);
    const c = await db.physicalCount.findUniqueOrThrow({ where: { id: r1.countId } });
    expect(c.systemQtyAtCount).toBe(20); // stored server-side for investigation, never returned to the operator
    const kase = await caseFor('SKU-70022');
    expect(kase?.state).toBe('EVIDENCE_RECEIVED');
    const exp = await getExposure(at('manager', 15));
    expect(exp.rows.filter((r) => r.skuId === s22).some((r) => r.state === 'CONFIRMED_SHORT')).toBe(true);
  });

  it('a safety deferral is written to the linked case history', async () => {
    const t = await db.countTask.findFirst({ where: { tenantId, status: 'ASSIGNED', caseId: { not: null } }, orderBy: { scheduledStartMin: 'desc' } });
    expect(t).not.toBeNull();
    const key = Object.keys(U).find((k) => U[k]!.id === t!.assignedToId)!;
    await deferUnsafe(at(key, 19), t!.id, 'Forklift working in the aisle');
    const acts = await db.caseAction.findMany({ where: { caseId: t!.caseId!, kind: 'COUNT_DEFERRED_SAFETY' } });
    expect(acts).toHaveLength(1);
    expect(acts[0]!.note).toBe('Forklift working in the aisle');
  });

  it('scenario A: triage → investigate → propose → segregated approval → export → simulated ack → reverify → partial close', async () => {
    const k0 = (await caseFor('SKU-70015'))!;
    let v = (await transitionCase(at('controller', 20), k0.id, 'TRIAGED', k0.version, null)).version;
    v = (await transitionCase(at('controller', 21), k0.id, 'INVESTIGATION', v, null)).version;
    await proposeCorrection(at('controller', 22), k0.id, { source: 'ERP', deltaQty: -5, reason: 'Blind count 10 at M-05-01; ERP overstated by unposted pick error', version: v });
    const k1 = await db.exceptionCase.findUniqueOrThrow({ where: { id: k0.id } });
    await proposeCorrection(at('controller', 23), k0.id, { source: 'WMS', locationCode: 'M-05-01', deltaQty: -2, reason: 'Blind count 10 vs WMS 12 at M-05-01', version: k1.version });
    const k2 = await db.exceptionCase.findUniqueOrThrow({ where: { id: k0.id } });
    v = (await transitionCase(at('controller', 24), k0.id, 'AWAITING_APPROVAL', k2.version, null)).version;
    expect(await code(transitionCase(at('controller', 25), k0.id, 'SOURCE_ACTION_PENDING', v, 'approve it'))).toBe('FORBIDDEN_ROLE');
    expect(await code(transitionCase(at('admin', 25), k0.id, 'SOURCE_ACTION_PENDING', v, 'admin approve'))).toBe('FORBIDDEN_ROLE');
    expect(await code(transitionCase(at('supervisor', 25), k0.id, 'SOURCE_ACTION_PENDING', v - 1, 'stale version'))).toBe('STALE_VERSION');
    v = (await transitionCase(at('supervisor', 26), k0.id, 'SOURCE_ACTION_PENDING', v, 'Count evidence and event trace reviewed')).version;
    const ex = await exportInstructions(at('controller', 27));
    expect(ex.count).toBe(2);
    expect(ex.csv).toContain('SKU-70015');
    const ack = await simulateSourceAck(at('controller', 30), k0.id);
    const row = await db.reconciliationRow.findFirstOrThrow({ where: { runId: ack.runId, skuId: k0.skuId, status: 'SELLABLE' } });
    expect([row.erpQty, row.wmsQty, row.physicalQty, row.classification, row.physicalState]).toEqual([10, 10, 10, 'MATCHED', 'MATCHED']);
    const k3 = await db.exceptionCase.findUniqueOrThrow({ where: { id: k0.id } });
    expect(k3.state).toBe('ACK_RECEIVED');
    v = (await transitionCase(at('controller', 31), k0.id, 'REVERIFIED', k3.version, null)).version;
    expect(await code(transitionCase(at('supervisor', 32), k0.id, 'RESOLVED', v, null))).toBe('SHORTAGE_REMAINS_USE_PARTIAL');
    await transitionCase(at('supervisor', 33), k0.id, 'PARTIALLY_RESOLVED', v, 'Records corrected; SO-10017 short 5, client decision pending');
    const detail = await caseDetail(at('manager', 34), k0.id);
    expect(detail.timeline.map((a) => a.toState)).toContain('PARTIALLY_RESOLVED');
    const audits = await db.auditEvent.count({ where: { tenantId, entityId: k0.id } });
    expect(audits).toBeGreaterThanOrEqual(7);
  });

  it('self-approval is forbidden even for a supervisor', async () => {
    const k = (await caseFor('SKU-70095'))!; // suspected duplicate: digital-only path
    let v = (await transitionCase(at('supervisor', 40), k.id, 'TRIAGED', k.version, null)).version;
    v = (await transitionCase(at('supervisor', 41), k.id, 'INVESTIGATION', v, null)).version;
    await proposeCorrection(at('supervisor', 42), k.id, { source: 'ERP', deltaQty: -6, reason: 'Goods receipt GR posted twice in ERP', version: v });
    const k1 = await db.exceptionCase.findUniqueOrThrow({ where: { id: k.id } });
    v = (await transitionCase(at('supervisor', 43), k.id, 'AWAITING_APPROVAL', k1.version, null)).version;
    expect(await code(transitionCase(at('supervisor', 44), k.id, 'SOURCE_ACTION_PENDING', v, 'approving my own'))).toBe('SELF_APPROVAL_FORBIDDEN');
  });

  it('scenario D: reallocation needs fresh verified stock at the target', async () => {
    const line = await db.orderLine.findFirstOrThrow({ where: { tenantId, order: { orderNo: 'SO-10057' } } });
    expect(await code(decideOrderLine(at('supervisor', 50), line.id, { decision: 'REALLOCATE', reason: 'stock found elsewhere', locationCode: 'M-09-02', qty: 3 }))).toBe('UNVERIFIED_TARGET');
  });

  it('scenario H: dispositions by a supervisor who did not raise the report', async () => {
    const ret = await db.fieldReport.findFirstOrThrow({ where: { tenantId, kind: 'RETURN' } });
    expect(ret.status).toBe('PENDING_INSPECTION');
    expect(await code(decideFieldReport(at('controller', 55), ret.id, 'RELEASED_SELLABLE', 'looks fine'))).toBe('FORBIDDEN');
    expect(await code(decideFieldReport(at('supervisor', 55), ret.id, 'RELEASED_SELLABLE', ''))).toBe('VALIDATION_FAILED');
    await decideFieldReport(at('supervisor', 56), ret.id, 'RELEASED_SELLABLE', 'Unopened, seal intact, inspected');
    expect(await code(decideFieldReport(at('supervisor', 56), ret.id, 'QUARANTINED', 'second decision'))).toBe('INVALID_STATE');
    const own = await createFieldReport(at('supervisor', 57), { kind: 'DAMAGE', skuId: ret.skuId, locationId: ret.locationId, quantity: 1, reason: 'CRUSHED', safeToHandle: true, idempotencyKey: 'sup-own' });
    expect(await code(decideFieldReport(at('supervisor', 58), own.id, 'WRITE_OFF_PROPOSED', 'own report'))).toBe('FORBIDDEN');
  });

  it('tenant isolation: another tenant sees none of the demo cases', async () => {
    const other = await db.tenant.create({ data: { name: 'Isolation probe', isDemo: false } });
    try {
      const probe: Actor = { tenantId: other.id, userId: U.manager!.id, role: 'OPS_MANAGER', siteId: null, clientId: null, now: T0, correlationId: randomUUID() };
      expect(await listCases(probe, { state: 'all' })).toEqual([]);
      const demoCase = (await caseFor('SKU-70015'))!;
      expect(await code(caseDetail(probe, demoCase.id))).toBe('NOT_FOUND');
      expect(await code(transitionCase(probe, demoCase.id, 'OPEN', demoCase.version, 'reopen please'))).toBe('NOT_FOUND');
    } finally {
      await db.tenant.delete({ where: { id: other.id } });
    }
  });

  it('floor operators cannot read cases; audit log is append-only', async () => {
    expect(await code(listCases(at('operator')))).toBe('FORBIDDEN');
    const a = await db.auditEvent.findFirstOrThrow({ where: { tenantId } });
    await expect(db.auditEvent.update({ where: { id: a.id }, data: { action: 'TAMPERED' } })).rejects.toThrow();
    await expect(db.auditEvent.delete({ where: { id: a.id } })).rejects.toThrow();
  });
});
