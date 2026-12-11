/**
 * Shift agent (scenario I) against the seeded synthetic tenant with the intelligence service down.
 * Morning plan → approval → counts, a safety deferral and an urgent order → agent run → supervisor approval.
 * Reseeds the test database before and after, so other files see the seeded state.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Role } from '@prisma/client';
import { db } from '@/lib/server/db';
import type { Actor } from '@/lib/server/actor';
import { createPlan, approvePlan } from '@/lib/server/services/planner';
import { startTask, submitCount, deferUnsafe } from '@/lib/server/services/field';
import { commitImport } from '@/lib/server/services/imports';
import { runShiftAgent, chooseOption, agentView } from '@/lib/server/agent/run';
import { TOOL_LIST, NOT_DELEGATED } from '@/lib/server/agent/tools';
import type { PlanResult } from '@/lib/domain/planner';
import type { PlanContext } from '@/lib/server/services/planner';

const FIX = path.resolve(__dirname, '..', '..', '..', '..', 'fixtures', 'demo');
const T0 = new Date('2026-12-11T05:00:00Z');
const reseed = () => execSync('npx tsx scripts/seed.ts --reset', { env: process.env, stdio: 'pipe' });
let tenantId = '';
let siteId = '';
const U: Record<string, { id: string; role: Role }> = {};
const at = (k: string, mins = 0): Actor => ({ tenantId, userId: U[k]!.id, role: U[k]!.role, siteId, clientId: null, now: new Date(T0.getTime() + mins * 60_000), correlationId: randomUUID() });
const code = (p: Promise<unknown>) => p.then(() => 'OK', (e: { code?: string }) => e.code ?? String(e));
type Stored = PlanResult & { context: PlanContext; changes?: { kept: number; reassigned: number; cancelled: string[]; added: number }; agentRunId?: string };

beforeAll(async () => {
  reseed();
  const t = await db.tenant.findFirstOrThrow({ where: { isDemo: true } });
  tenantId = t.id;
  siteId = (await db.site.findFirstOrThrow({ where: { tenantId } })).id;
  for (const m of await db.membership.findMany({ where: { tenantId }, include: { user: true } })) U[m.user.email.split('@')[0]!] = { id: m.userId, role: m.role };
});
afterAll(async () => {
  await db.$disconnect();
  reseed();
});

describe('shift agent', () => {
  it('has no tool that approves, counts, corrects, exports, adjusts or closes', () => {
    const names = TOOL_LIST.map((t) => t.name);
    for (const n of NOT_DELEGATED) expect(names).not.toContain(n);
    expect(new Set(TOOL_LIST.map((t) => t.effect))).toEqual(new Set(['READ', 'ANALYSE', 'PROPOSE']));
    for (const t of TOOL_LIST) expect(t.roles).not.toContain('FLOOR_OPERATOR');
  });

  it('decision rule: no gain → nothing proposed; re-plan only when it protects more than the top-up', () => {
    const opt = (mode: 'TOP_UP' | 'REPLAN', p: number) => ({ mode, protectedLines: p, coveredByCommitted: 30, newlyCovered: 0, linesInScope: 50, minutesUsed: 0, budgetMins: 0, solver: 'X', solverStatus: 'OPTIMAL', fallback: null, changes: { kept: 0, reassigned: 0, cancelled: 0, added: 0 } });
    expect(chooseOption(30, opt('TOP_UP', 30), opt('REPLAN', 30)).choice).toBe('NONE');
    expect(chooseOption(30, opt('TOP_UP', 32), opt('REPLAN', 32)).choice).toBe('TOP_UP');
    expect(chooseOption(30, opt('TOP_UP', 31), opt('REPLAN', 33)).choice).toBe('REPLAN');
    expect(chooseOption(30, null, null).choice).toBe('NONE');
  });

  it('only planner roles can run it', async () => {
    expect(await code(runShiftAgent(at('operator')))).toBe('FORBIDDEN');
    expect(await code(runShiftAgent(at('client')))).toBe('FORBIDDEN');
  });

  it('reacts to a deferral and an urgent order: records every step, proposes a draft, never approves', async () => {
    const morning = await createPlan(at('controller'), { policy: 'DETERMINISTIC' });
    await approvePlan(at('supervisor', 1), morning.id, 'Morning plan');
    const tasks = await db.countTask.findMany({ where: { tenantId, status: 'ASSIGNED' }, orderBy: [{ scheduledStartMin: 'asc' }, { id: 'asc' }] });
    const mine = (k: string) => tasks.filter((t) => t.assignedToId === U[k]!.id);
    const [a, b] = mine('operator');
    await startTask(at('operator', 5), a!.id, a!.version);
    await submitCount(at('operator', 11), a!.id, { observedQty: 5, uom: 'EA', idempotencyKey: `i-${a!.id}`, checks: ['PPE_WORN', 'AREA_CLEAR'], version: a!.version + 1 });
    await deferUnsafe(at('operator', 13), b!.id, 'Forklift working in the aisle');
    const [c] = mine('operator2');
    await startTask(at('operator2', 6), c!.id, c!.version); // stays in progress: must never be touched
    await commitImport(at('controller', 15), 'ORDERS', 'orders_urgent_2026-12-11.csv', fs.readFileSync(path.join(FIX, 'orders_urgent_2026-12-11.csv'), 'utf8'));

    const run = await runShiftAgent(at('controller', 20));
    const steps = await db.agentStep.findMany({ where: { runId: run.runId }, orderBy: { seq: 'asc' } });
    expect(steps.map((s) => s.seq)).toEqual(steps.map((_, i) => i + 1));
    expect(steps.filter((s) => s.kind === 'TOOL').map((s) => s.tool)).toEqual(['read_shift_signals', 'check_source_pairing', 'run_reconciliation', 'measure_order_exposure', 'solve_plan_option', 'solve_plan_option', 'propose_plan']);
    expect(steps.every((s) => s.status === 'OK')).toBe(true);
    const sig = steps[0]!.output as { deferred: { locationCode: string }[]; submitted: number; imports: { fileName: string }[]; open: { inProgress: number } };
    expect(sig.deferred).toHaveLength(1);
    expect(sig.submitted).toBe(1);
    expect(sig.imports.map((i) => i.fileName)).toContain('orders_urgent_2026-12-11.csv');
    expect(sig.open.inProgress).toBe(1);

    const o = run.outcome as { staticLines: number; choice: string; topUp: { protectedLines: number }; replan: { protectedLines: number }; lines: { gained: { orderNo: string }[]; lost: unknown[] } };
    expect(run.status).toBe('PROPOSED');
    expect(o.choice).toBe(chooseOption(o.staticLines, o.topUp as never, o.replan as never).choice);
    const chosen = o.choice === 'REPLAN' ? o.replan : o.topUp;
    expect(chosen.protectedLines).toBeGreaterThan(o.staticLines);
    expect(o.lines.gained.length - o.lines.lost.length).toBe(chosen.protectedLines - o.staticLines);

    // The proposal is a draft by the person who ran the agent, linked to the run; the deferred position is not sent back out.
    const plan = await db.verificationPlan.findUniqueOrThrow({ where: { id: run.planId! } });
    expect(plan.status).toBe('DRAFT');
    expect(plan.createdById).toBe(U.controller!.id);
    const r = plan.result as unknown as Stored;
    expect(r.agentRunId).toBe(run.runId);
    expect(r.context.mode).toBe(o.choice);
    expect(r.schedule.map((s) => s.taskId)).not.toContain(`${b!.skuId}|${b!.locationId}`);
    expect(r.schedule.map((s) => s.taskId)).not.toContain(`${c!.skuId}|${c!.locationId}`);

    // Every non-read tool call and the run itself are in the audit log.
    const audits = await db.auditEvent.findMany({ where: { tenantId, entity: 'AgentRun', entityId: run.runId } });
    expect(audits.filter((x) => x.action === 'AGENT_TOOL_CALL')).toHaveLength(steps.filter((s) => s.kind === 'TOOL' && s.effect !== 'READ').length);
    expect(audits.map((x) => x.action)).toEqual(expect.arrayContaining(['AGENT_RUN_STARTED', 'AGENT_RUN_FINISHED']));
    expect(await db.auditEvent.count({ where: { tenantId, entity: 'VerificationPlan', entityId: plan.id, action: 'PLAN_APPROVED' } })).toBe(0);

    // Segregation holds: the controller who ran it cannot approve; a supervisor can, and the changes are applied as shown.
    expect(await code(approvePlan(at('controller', 21), plan.id, null))).toBe('FORBIDDEN');
    const before = await db.countTask.findUniqueOrThrow({ where: { id: c!.id } });
    const res = await approvePlan(at('supervisor', 22), plan.id, 'Urgent order SO-30001 needs verified stock');
    if (r.context.mode === 'REPLAN') {
      expect(res).toMatchObject({ kept: r.changes!.kept, reassigned: r.changes!.reassigned, cancelled: r.changes!.cancelled.length });
      for (const id of r.changes!.cancelled) expect((await db.countTask.findUniqueOrThrow({ where: { id } })).status).toBe('CANCELLED');
    }
    const after = await db.countTask.findUniqueOrThrow({ where: { id: c!.id } });
    expect(after).toMatchObject({ status: 'IN_PROGRESS', assignedToId: before.assignedToId, dueAt: before.dueAt });
    // No operator is double-booked: each operator's open counts never overlap in time.
    for (const k of ['operator', 'operator2']) {
      const open = await db.countTask.findMany({ where: { tenantId, assignedToId: U[k]!.id, status: { in: ['ASSIGNED', 'IN_PROGRESS'] }, planId: plan.id }, orderBy: { scheduledStartMin: 'asc' } });
      for (let i = 1; i < open.length; i++) expect(open[i]!.scheduledStartMin!).toBeGreaterThanOrEqual(open[i - 1]!.scheduledStartMin! + open[i - 1]!.durationMins);
    }
    const view = await agentView(at('controller', 23), run.runId);
    expect(view.run?.plan?.status).toBe('APPROVED');
  });

  it('a re-plan goes stale if a count it would change is started before approval', async () => {
    await commitImport(at('controller', 30), 'ORDERS', 'orders_urgent_2026-12-11.csv', fs.readFileSync(path.join(FIX, 'orders_urgent_2026-12-11.csv'), 'utf8'));
    const p = await createPlan(at('controller', 31), { policy: 'DETERMINISTIC', mode: 'REPLAN' });
    const r = p.result as unknown as Stored;
    const target = r.context.replannable?.[0];
    expect(target).toBeDefined();
    const t = await db.countTask.findUniqueOrThrow({ where: { id: target!.taskId } });
    const who = Object.keys(U).find((k) => U[k]!.id === t.assignedToId)!;
    await startTask(at(who, 32), t.id, t.version);
    expect(await code(approvePlan(at('supervisor', 33), p.id, 'late approval'))).toBe('PLAN_STALE');
  });

  it('acts with the role of the person who runs it: a manager may not reconcile, so that step is blocked and recorded', async () => {
    const run = await runShiftAgent(at('manager', 40));
    const rc = await db.agentStep.findFirstOrThrow({ where: { runId: run.runId, tool: 'run_reconciliation' } });
    expect(rc.status).toBe('BLOCKED');
    const next = await db.agentStep.findFirstOrThrow({ where: { runId: run.runId, seq: rc.seq + 1 } });
    expect(next.message).toBe('agent.decide.useLatestRecon');
    expect(['PROPOSED', 'NO_ACTION']).toContain(run.status);
  });

  it('a double click starts one run, not two', async () => {
    const results = await Promise.allSettled([runShiftAgent(at('controller', 50)), runShiftAgent(at('controller', 50))]);
    const codes = results.map((r) => (r.status === 'fulfilled' ? 'OK' : (r.reason as { code?: string }).code));
    expect(codes.sort()).toEqual(['AGENT_BUSY', 'OK']);
  });

  it('a run left RUNNING by a restart is closed as interrupted instead of blocking every later run', async () => {
    const orphan = await db.agentRun.create({ data: { tenantId, kind: 'SHIFT_REPLAN', status: 'RUNNING', startedById: U.controller!.id, startedAt: new Date(T0.getTime() + 55 * 60_000), correlationId: randomUUID() } });
    const run = await runShiftAgent(at('controller', 56));
    expect(['PROPOSED', 'NO_ACTION']).toContain(run.status);
    const closed = await db.agentRun.findUniqueOrThrow({ where: { id: orphan.id } });
    expect(closed.status).toBe('FAILED');
    expect((closed.outcome as { reason?: string }).reason).toBe('INTERRUPTED');
    expect(await db.auditEvent.count({ where: { entityId: orphan.id, action: 'AGENT_RUN_FINISHED' } })).toBe(1);
  });
});
