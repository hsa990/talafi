import fs from 'node:fs';
import path from 'node:path';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db';
import { audit } from '../audit';
import type { Actor } from '../actor';
import { callIntelligence } from '../intelligence';

const SAVED = path.resolve(process.cwd(), '..', '..', 'artifacts', 'lab', 'saved-run-v1.json');

export async function loadSavedLabRun(tenantId: string) {
  if (!fs.existsSync(SAVED)) throw new Error('saved run file missing — run python -m app.simulator.run_saved');
  const json = JSON.parse(fs.readFileSync(SAVED, 'utf8'));
  return db.simulationRun.create({
    data: { tenantId, label: 'Saved run v1 — 20 seeds normal + 5 regimes + budget sensitivity', saved: true, status: 'COMPLETED', config: { source: 'artifacts/lab/saved-run-v1.json', generatedAt: json.generated_at, modelVersion: json.model_version }, result: json as Prisma.InputJsonValue, finishedAt: new Date(json.generated_at) },
  });
}

export const zLiveRequest = z.object({
  seeds: z.array(z.number().int().min(1).max(1_000_000)).min(1).max(5),
  regime: z.enum(['normal', 'peak', 'damage', 'delayed_posting', 'misplaced', 'low_signal']),
  horizonDays: z.number().int().min(1).max(14),
  budgetMins: z.number().int().min(10).max(480),
  auditMins: z.number().int().min(0).max(120),
  policies: z.array(z.enum(['NONE', 'RANDOM', 'ABC', 'LARGEST_GAP', 'DETERMINISTIC', 'ML_ENHANCED'])).min(1),
});

/** Bounded synchronous live run; the run row records RUNNING -> COMPLETED/FAILED (durable state). */
export async function runLive(actor: Actor, req: z.infer<typeof zLiveRequest>) {
  const busy = await db.simulationRun.count({ where: { tenantId: actor.tenantId, status: 'RUNNING', createdAt: { gte: new Date(Date.now() - 5 * 60_000) } } });
  if (busy) throw new Error('ANOTHER_RUN_IN_PROGRESS');
  const run = await db.simulationRun.create({ data: { tenantId: actor.tenantId, label: `Live run · ${req.regime} · ${req.seeds.length} seed(s)`, status: 'RUNNING', config: req as Prisma.InputJsonValue, createdById: actor.userId } });
  try {
    const result = await callIntelligence('/v1/simulate', req, z.record(z.string(), z.unknown()), { timeoutMs: 120_000 });
    const done = await db.simulationRun.update({ where: { id: run.id }, data: { status: 'COMPLETED', result: result as Prisma.InputJsonValue, finishedAt: new Date() } });
    await db.$transaction((tx) => audit(tx, actor, { entity: 'SimulationRun', entityId: run.id, action: 'SIMULATION_COMPLETED', next: { regime: req.regime, seeds: req.seeds }, correlationId: actor.correlationId }));
    return done;
  } catch (e) {
    await db.simulationRun.update({ where: { id: run.id }, data: { status: 'FAILED', error: e instanceof Error ? e.message : 'FAILED', finishedAt: new Date() } });
    throw e;
  }
}

/** Read model: the latest saved (offline, persisted) run and the most recent live runs. Numbers come only from stored runs. */
export async function labView(actor: Actor) {
  const [saved, live] = await Promise.all([
    db.simulationRun.findFirst({ where: { tenantId: actor.tenantId, saved: true, status: 'COMPLETED' }, orderBy: { createdAt: 'desc' } }),
    db.simulationRun.findMany({ where: { tenantId: actor.tenantId, saved: false }, orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);
  return {
    saved: saved && { id: saved.id, label: saved.label, finishedAt: saved.finishedAt?.toISOString() ?? null, result: saved.result as unknown as SavedResult },
    live: live.map((r) => ({ id: r.id, label: r.label, status: r.status, error: r.error, createdAt: r.createdAt.toISOString(), config: r.config as Record<string, unknown>, result: (r.result ?? null) as unknown as Experiment | null })),
  };
}
export interface Stat { mean: number; sd: number; n: number }
export interface Paired { metric: string; a: string; b: string; mean_diff: number; ci95: [number, number]; n: number; a_better_seeds: number }
export interface Experiment { config: Record<string, unknown>; n_seeds: number; summary: Record<string, Record<string, Stat>>; paired: Paired[] }
export interface SavedResult { generated_at: string; model_version: string; experiments: Record<string, Experiment>; budget_sensitivity: Record<string, Experiment>; seconds: number }
export type LabView = Awaited<ReturnType<typeof labView>>;
