import { describe, it, expect } from 'vitest';
import { solvePlan, validateResult, type PlanInput, type PlanTaskInput } from '@/lib/domain/planner';

const task = (id: string, p: Partial<PlanTaskInput> = {}): PlanTaskInput => ({ id, skuId: id, locationId: 'L-' + id, durationMins: 5, safetyClass: 'FLOOR', requiredQualification: null, accessFromMin: null, accessToMin: null, deadlineMin: null, mandatory: false, safetyEligible: true, safetyNote: null, risk: null, knownGap: null, ...p });
const scenarioC = (policy: PlanInput['policy']): PlanInput => ({
  contractVersion: '1', policy, budgetMins: 12,
  workers: [{ id: 'W1', shiftMins: 480, qualifications: [] }],
  tasks: [task('BIG', { durationMins: 7, knownGap: 100 }), task('GAP3', { durationMins: 7, knownGap: 3 }), task('MATCHED', { durationMins: 5, knownGap: 0 })],
  lines: [
    ...['a', 'b', 'c', 'd'].map((l) => ({ lineId: 'gap-' + l, requiredTaskIds: ['GAP3'], deadlineMin: 120, confirmedShort: false })),
    ...['a', 'b', 'c'].map((l) => ({ lineId: 'm-' + l, requiredTaskIds: ['MATCHED'], deadlineMin: 120, confirmedShort: false })),
  ],
});

describe('verification planner', () => {
  it('scenario C: order-aware plan covers 7 distinct lines in 12 minutes; largest-gap covers 3', () => {
    const det = solvePlan(scenarioC('DETERMINISTIC'));
    expect(det.status).toBe('OPTIMAL');
    expect(det.coveredLineIds).toHaveLength(7);
    expect(det.minutesUsed).toBe(12);
    expect(validateResult(scenarioC('DETERMINISTIC'), det)).toEqual([]);
    const base = solvePlan(scenarioC('LARGEST_GAP'));
    expect(base.schedule[0]!.taskId).toBe('BIG');
    expect(base.coveredLineIds).toEqual(['m-a', 'm-b', 'm-c']);
  });
  it('scenario F: unsafe tasks are excluded with reason, never scheduled', () => {
    const inp = scenarioC('DETERMINISTIC');
    inp.tasks[1] = { ...inp.tasks[1]!, safetyEligible: false, safetyNote: 'LIVE_AISLE_NO_WINDOW' };
    const r = solvePlan(inp);
    expect(r.schedule.map((s) => s.taskId)).not.toContain('GAP3');
    expect(r.omitted.find((o) => o.taskId === 'GAP3')?.reason).toBe('SAFETY_INELIGIBLE');
    expect(validateResult(inp, r)).toEqual([]);
  });
  it('upper rack task only goes to a qualified worker inside the access window', () => {
    const inp: PlanInput = { contractVersion: '1', policy: 'DETERMINISTIC', budgetMins: 60,
      workers: [{ id: 'W1', shiftMins: 480, qualifications: [] }, { id: 'W2', shiftMins: 480, qualifications: ['REACH_TRUCK'] }],
      tasks: [task('UP', { safetyClass: 'UPPER_RACK', requiredQualification: 'REACH_TRUCK', accessFromMin: 60, accessToMin: 120, durationMins: 10 })],
      lines: [{ lineId: 'l1', requiredTaskIds: ['UP'], deadlineMin: 200, confirmedShort: false }] };
    const r = solvePlan(inp);
    expect(r.schedule[0]).toMatchObject({ workerId: 'W2', startMin: 60, endMin: 70 });
    expect(validateResult(inp, r)).toEqual([]);
  });
  it('mid-shift: new work starts after a worker\'s committed minutes, and a schedule that ignores them is rejected', () => {
    const inp: PlanInput = { contractVersion: '1', policy: 'DETERMINISTIC', budgetMins: 30,
      workers: [{ id: 'W1', shiftMins: 60, qualifications: [], availableFromMin: 50 }, { id: 'W2', shiftMins: 60, qualifications: [], availableFromMin: 10 }],
      tasks: [task('A', { durationMins: 6 }), task('B', { durationMins: 6 })],
      lines: [{ lineId: 'a', requiredTaskIds: ['A'], deadlineMin: 20, confirmedShort: false }, { lineId: 'b', requiredTaskIds: ['B'], deadlineMin: 58, confirmedShort: false }] };
    const r = solvePlan(inp);
    expect(r.coveredLineIds.sort()).toEqual(['a', 'b']);
    expect(r.schedule.find((s) => s.taskId === 'A')).toMatchObject({ workerId: 'W2', startMin: 10 });
    for (const s of r.schedule) expect(s.startMin).toBeGreaterThanOrEqual(inp.workers.find((w) => w.id === s.workerId)!.availableFromMin!);
    expect(validateResult(inp, r)).toEqual([]);
    const bad = { ...r, schedule: [{ ...r.schedule[0]!, workerId: 'W1', startMin: 0, endMin: 6 }] };
    expect(validateResult(inp, bad).some((e) => e.startsWith('COMMITTED_TIME'))).toBe(true);
  });
  it('mid-shift: a count stays with the operator who holds it when that costs no line', () => {
    const inp: PlanInput = { contractVersion: '1', policy: 'DETERMINISTIC', budgetMins: 20,
      workers: [{ id: 'W1', shiftMins: 60, qualifications: [] }, { id: 'W2', shiftMins: 60, qualifications: [] }],
      tasks: [task('A', { durationMins: 5, preferredWorkerId: 'W2' }), task('B', { durationMins: 5, preferredWorkerId: 'W2' })],
      lines: [{ lineId: 'a', requiredTaskIds: ['A'], deadlineMin: 30, confirmedShort: false }, { lineId: 'b', requiredTaskIds: ['B'], deadlineMin: 30, confirmedShort: false }] };
    const r = solvePlan(inp);
    expect(r.coveredLineIds.length).toBe(2);
    expect(r.schedule.every((s) => s.workerId === 'W2')).toBe(true);
    // ...but not when keeping it would lose a line: both now due by minute 6, so one must move.
    const tight = { ...inp, lines: inp.lines.map((l) => ({ ...l, deadlineMin: 6 })) };
    const r2 = solvePlan(tight);
    expect(r2.coveredLineIds.length).toBe(2);
    expect(new Set(r2.schedule.map((s) => s.workerId)).size).toBe(2);
  });
  it('a line needing two positions is covered only if both are verified by its deadline', () => {
    const inp: PlanInput = { contractVersion: '1', policy: 'DETERMINISTIC', budgetMins: 10,
      workers: [{ id: 'W1', shiftMins: 480, qualifications: [] }],
      tasks: [task('A', { durationMins: 6 }), task('B', { durationMins: 6 }), task('C', { durationMins: 4 })],
      lines: [{ lineId: 'two', requiredTaskIds: ['A', 'B'], deadlineMin: 100, confirmedShort: false }, { lineId: 'one', requiredTaskIds: ['C'], deadlineMin: 100, confirmedShort: false }] };
    const r = solvePlan(inp);
    expect(r.coveredLineIds).toEqual(['one']);
  });
  it('deadlines bind: a task that cannot finish before pick start does not count', () => {
    const inp = scenarioC('DETERMINISTIC');
    inp.lines = inp.lines.map((l) => (l.lineId.startsWith('gap') ? { ...l, deadlineMin: 6 } : l));
    const r = solvePlan(inp);
    expect(r.coveredLineIds.every((l) => l.startsWith('m-'))).toBe(true);
  });
  it('mandatory tasks are always scheduled or the plan is reported infeasible', () => {
    const inp = scenarioC('DETERMINISTIC');
    inp.tasks.push(task('MAND', { mandatory: true, durationMins: 5 }));
    const r = solvePlan(inp);
    expect(r.schedule.map((s) => s.taskId)).toContain('MAND');
    inp.budgetMins = 3;
    expect(solvePlan(inp).status).toBe('INFEASIBLE');
  });
  it('ML weighting prefers uncertain lines but confirmed shortages dominate', () => {
    const inp: PlanInput = { contractVersion: '1', policy: 'ML_ENHANCED', budgetMins: 5,
      workers: [{ id: 'W1', shiftMins: 480, qualifications: [] }],
      tasks: [task('RISKY', { risk: 0.9 }), task('SHORT', { risk: 0.1 })],
      lines: [{ lineId: 'r', requiredTaskIds: ['RISKY'], deadlineMin: null, confirmedShort: false }, { lineId: 's', requiredTaskIds: ['SHORT'], deadlineMin: null, confirmedShort: true }] };
    expect(solvePlan(inp).coveredLineIds).toEqual(['s']);
  });
  it('property: random instances always produce valid schedules (exact and greedy)', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let k = 0; k < 40; k++) {
      const n = 4 + Math.floor(rnd() * 16);
      const tasks = Array.from({ length: n }, (_, i) => task('T' + i, { durationMins: 2 + Math.floor(rnd() * 9), safetyEligible: rnd() > 0.1, requiredQualification: rnd() > 0.8 ? 'REACH_TRUCK' : null, accessFromMin: rnd() > 0.8 ? 30 : null, accessToMin: rnd() > 0.8 ? 90 : null }));
      const lines = Array.from({ length: 10 }, (_, i) => ({ lineId: 'L' + i, requiredTaskIds: [...new Set([tasks[Math.floor(rnd() * n)]!.id, ...(rnd() > 0.7 ? [tasks[Math.floor(rnd() * n)]!.id] : [])])], deadlineMin: rnd() > 0.5 ? 20 + Math.floor(rnd() * 100) : null, confirmedShort: false }));
      const inp: PlanInput = { contractVersion: '1', policy: 'DETERMINISTIC', budgetMins: 10 + Math.floor(rnd() * 50), workers: [{ id: 'W1', shiftMins: 240, qualifications: [] }, { id: 'W2', shiftMins: 240, qualifications: ['REACH_TRUCK'] }], tasks, lines };
      const r = solvePlan(inp);
      expect(validateResult(inp, r)).toEqual([]);
    }
  });
});
