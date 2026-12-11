/**
 * Client for the private Python intelligence service. Browser never calls it.
 * Timeouts on every call, a small circuit breaker, and response-contract validation (zod).
 * Only idempotent reads/computations are retried; nothing here writes.
 */
import { z, type ZodType } from 'zod';

const BASE = process.env.INTELLIGENCE_URL ?? 'http://127.0.0.1:8008';
/** INTELLIGENCE_URL=disabled: no intelligence service in this deployment (e.g. Netlify). Never probed; planning uses the TypeScript fallback. */
const DISABLED = BASE === 'disabled';
const TOKEN = process.env.INTELLIGENCE_TOKEN ?? '';

export class IntelligenceUnavailable extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

const breaker = { failures: 0, openUntil: 0 };

export async function callIntelligence<T>(path: string, body: unknown, schema: ZodType<T>, opts: { timeoutMs?: number; method?: 'GET' | 'POST'; retries?: number } = {}): Promise<T> {
  if (Date.now() < breaker.openUntil) throw new IntelligenceUnavailable('CIRCUIT_OPEN');
  if (!TOKEN) throw new IntelligenceUnavailable('NOT_CONFIGURED');
  // A hung service would otherwise hold a request for the full solver timeout. The readiness probe is capped
  // at 1.5 s and cached for 15 s, so a dead or hung service sends callers to their fallback almost at once.
  const st = await intelligenceStatus();
  if (st.status === 'unavailable') throw new IntelligenceUnavailable(st.reason === 'CIRCUIT_OPEN' ? 'CIRCUIT_OPEN' : 'NOT_READY');
  const attempts = 1 + (opts.retries ?? 0);
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), opts.timeoutMs ?? 8000);
    try {
      const res = await fetch(BASE + path, {
        method: opts.method ?? 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
        body: opts.method === 'GET' ? undefined : JSON.stringify(body),
        signal: ac.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (res.status >= 500) throw new IntelligenceUnavailable(`HTTP_${res.status}`);
      const json = await res.json();
      if (!res.ok) throw new IntelligenceUnavailable(json?.detail?.code ?? `HTTP_${res.status}`);
      const parsed = schema.safeParse(json);
      if (!parsed.success) throw new IntelligenceUnavailable('CONTRACT_VIOLATION');
      breaker.failures = 0;
      return parsed.data;
    } catch (e) {
      clearTimeout(timer);
      last = e;
      if (e instanceof IntelligenceUnavailable && e.reason.startsWith('HTTP_4')) break;
    }
  }
  breaker.failures++;
  if (breaker.failures >= 3) breaker.openUntil = Date.now() + 30_000;
  const err = last instanceof IntelligenceUnavailable ? last : new IntelligenceUnavailable(last instanceof Error && last.name === 'AbortError' ? 'TIMEOUT' : 'UNREACHABLE');
  // Callers fall back to the deterministic path; the log makes the degradation visible.
  console.warn(JSON.stringify({ level: 'warn', msg: 'intelligence_unavailable', path, reason: err.reason, failures: breaker.failures, circuitOpen: Date.now() < breaker.openUntil }));
  throw err;
}

type Status = { status: 'ready' | 'degraded' | 'unavailable'; model: string | null; reason?: string };
let statusCache: { at: number; value: Promise<Status> } | null = null;

/** Shown in the app shell on every page, so it is cached for 15 s and never blocks a page for more than 1.5 s. */
export function intelligenceStatus(): Promise<Status> {
  if (Date.now() < breaker.openUntil) return Promise.resolve({ status: 'unavailable', model: null, reason: 'CIRCUIT_OPEN' });
  if (statusCache && Date.now() - statusCache.at < 15_000) return statusCache.value;
  statusCache = { at: Date.now(), value: probeStatus() };
  return statusCache.value;
}

async function probeStatus(): Promise<Status> {
  if (DISABLED) return { status: 'unavailable', model: null, reason: 'NOT_CONFIGURED' };
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 1500);
    const r = await fetch(BASE + '/ready', { signal: ac.signal, cache: 'no-store' });
    clearTimeout(t);
    const j = (await r.json()) as { status: string; model: string | null; reason?: string };
    return { status: j.status === 'ready' ? 'ready' : 'degraded', model: j.model, reason: j.reason };
  } catch {
    return { status: 'unavailable', model: null, reason: 'UNREACHABLE' };
  }
}

export const zPlanResult = z.object({
  contractVersion: z.literal('1'),
  policy: z.enum(['DETERMINISTIC', 'ML_ENHANCED', 'LARGEST_GAP']),
  solver: z.enum(['EXACT_TS', 'GREEDY_TS', 'CPSAT']),
  status: z.enum(['OPTIMAL', 'FEASIBLE', 'TIMEOUT', 'INFEASIBLE']),
  budgetMins: z.number().int(),
  minutesUsed: z.number().int(),
  objective: z.number(),
  coveredLineIds: z.array(z.string()),
  totalLines: z.number().int(),
  schedule: z.array(z.object({ taskId: z.string(), workerId: z.string(), startMin: z.number().int(), endMin: z.number().int(), linesServed: z.array(z.string()), reason: z.string() })),
  omitted: z.array(z.object({ taskId: z.string(), reason: z.string(), detail: z.string().nullish() })),
  notes: z.array(z.string()),
});

export const zPrediction = z.object({
  score: z.number().min(0).max(1),
  rule_score: z.number().min(0).max(1),
  features: z.record(z.string(), z.number()),
  explanation: z.object({ method: z.string(), top: z.array(z.object({ feature: z.string(), value: z.number(), contribution_log_odds: z.number() })) }),
  data_quality: z.object({ issues: z.array(z.string()), events: z.number(), counts: z.number() }),
});
export const zPredictResponse = z.object({ modelVersion: z.string(), algorithm: z.string(), calibrated: z.boolean(), featureContract: z.string(), features: z.array(z.string()), predictions: z.array(zPrediction) });
