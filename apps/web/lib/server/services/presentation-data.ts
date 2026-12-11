import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db';
import { latestRun } from './recon';

/**
 * Everything Presentation Mode shows besides the live walkthrough, read from persisted artifacts at page
 * load so scenes render offline afterwards: the saved simulation run, the active model's held-out metrics
 * and the synthetic demo tenant's latest reconciliation. No number is computed for the slide.
 */
const ROOT = path.resolve(process.cwd(), '..', '..');
type Stat = { mean: number; sd: number; n: number };
type Paired = { metric: string; a: string; b: string; mean_diff: number; ci95: [number, number]; n: number; a_better_seeds: number };

export async function presentationData() {
  const lab = readLab();
  const [model, demo] = await Promise.all([modelMetrics(), demoReport()]);
  return { lab, model, demo };
}
export type PresentationData = Awaited<ReturnType<typeof presentationData>>;

function readLab() {
  const file = path.join(ROOT, 'artifacts', 'lab', 'saved-run-v1.json');
  if (!fs.existsSync(file)) return null;
  const j = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    generated_at: string;
    experiments: Record<string, { config: { seeds: number[]; horizon_days: number; budget_mins_per_day: number; random_audit_mins_per_day: number }; n_seeds: number; summary: Record<string, Record<string, Stat>>; paired: Paired[] }>;
  };
  const n = j.experiments.normal!;
  const pick = (p: string) => {
    const s = n.summary[p]!;
    const m = (k: string) => (s[k] ? s[k]!.mean : null);
    return {
      shortLines: m('short_lines'),
      prePick: m('pre_pick_detections'),
      recovered: m('recovered_lines_vs_none'),
      countMinutes: m('count_minutes'),
      sla: m('sla_compliance'),
      endAccuracy: m('end_accuracy_latent'),
      adjustmentHalalas: m('adjustment_gross_halalas'),
      discrepancies: m('discrepancies_found'),
    };
  };
  return {
    generatedAt: j.generated_at,
    seeds: n.n_seeds,
    horizonDays: n.config.horizon_days,
    budgetMinsPerDay: n.config.budget_mins_per_day,
    auditMinsPerDay: n.config.random_audit_mins_per_day,
    policies: { NONE: pick('NONE'), RANDOM: pick('RANDOM'), ABC: pick('ABC'), LARGEST_GAP: pick('LARGEST_GAP'), DETERMINISTIC: pick('DETERMINISTIC'), ML_ENHANCED: pick('ML_ENHANCED') },
    paired: n.paired.filter((p) => p.metric === 'short_lines').map((p) => ({ a: p.a, b: p.b, diff: p.mean_diff, ci: p.ci95, n: p.n, significant: p.ci95[0] > 0 || p.ci95[1] < 0 })),
  };
}

async function modelMetrics() {
  const m = await db.modelVersion.findFirst({ where: { isActive: true }, orderBy: { trainedAt: 'desc' } });
  if (!m) return null;
  const t = (m.metrics as { test?: { pr_auc?: number; roc_auc?: number; brier?: number; baselines?: Record<string, { pr_auc?: number }> } }).test ?? {};
  return { version: m.version, algorithm: m.algorithm, dataMode: m.dataMode, prAuc: t.pr_auc ?? null, rocAuc: t.roc_auc ?? null, brier: t.brier ?? null, baselines: Object.fromEntries(Object.entries(t.baselines ?? {}).map(([k, v]) => [k, v.pr_auc ?? null])) };
}

async function demoReport() {
  const tenant = await db.tenant.findFirst({ where: { isDemo: true }, orderBy: { createdAt: 'desc' } });
  if (!tenant) return null;
  const run = await latestRun(tenant.id);
  if (!run) return null;
  const rows = await db.reconciliationRow.groupBy({ by: ['classification'], where: { runId: run.id, status: 'SELLABLE' }, _count: { _all: true } });
  const shelf = await db.reconciliationRow.count({ where: { runId: run.id, status: 'SELLABLE', physicalState: 'MISMATCH' } });
  const causes = await db.exceptionCase.groupBy({ by: ['rootCauseCode'], where: { tenantId: tenant.id, state: { notIn: ['RESOLVED', 'CANCELLED', 'PARTIALLY_RESOLVED'] } }, _count: { _all: true } });
  return {
    cutoffAt: run.cutoffAt.toISOString(),
    byClass: Object.fromEntries(rows.map((r) => [r.classification, r._count._all])),
    compared: rows.reduce((s, r) => s + r._count._all, 0),
    shelfMismatch: shelf,
    openCases: causes.reduce((s, c) => s + c._count._all, 0),
    byCause: causes.map((c) => ({ code: c.rootCauseCode ?? 'UNEXPLAINED', n: c._count._all })).sort((a, b) => b.n - a.n),
  };
}
