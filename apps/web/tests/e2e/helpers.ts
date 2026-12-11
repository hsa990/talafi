import { request, type APIRequestContext } from '@playwright/test';
export const BASE = process.env.E2E_URL ?? 'http://localhost:3000';
export const ORIGIN = { origin: BASE };
/** A fresh API context signed in through the demo endpoint as a given seeded user. */
export async function as(role: string, userKey?: string): Promise<APIRequestContext> {
  const ctx = await request.newContext({ baseURL: BASE });
  const r = await ctx.post('/api/v1/auth/demo', { data: { role, userKey }, headers: ORIGIN });
  if (!r.ok()) throw new Error(`demo sign-in ${role} failed: ${r.status()}`);
  return ctx;
}
/** Every key in a JSON value, recursively. */
export function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
}
