import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import type { Role } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { requireSession, type SessionCtx } from './auth';
import { AppError } from './errors';

export interface ApiCtx {
  session: SessionCtx;
  requestId: string;
  req: NextRequest;
}

const MAX_JSON = 256 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLOW_MS = 1500;

/** Proxy headers are trusted only when the deployment says a trusted proxy sets them. */
export const trustProxy = () => process.env.TRUST_PROXY === 'true';

/**
 * In-process sliding-window limiter. Enough for one demo process; a multi-instance
 * deployment needs a shared store or edge limiting (see docs/security.md).
 */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    const retry = Math.ceil((windowMs - (now - arr[0]!)) / 1000);
    throw new AppError('RATE_LIMITED', `Too many requests. Try again in ${retry} s.`, 429);
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 10_000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1]! > 600_000) hits.delete(k);
}

export function errorResponse(e: unknown, requestId: string) {
  if (e instanceof AppError) {
    return NextResponse.json({ code: e.code, message: e.message, fieldErrors: e.fieldErrors ?? null, requestId }, { status: e.status, headers: { 'x-request-id': requestId } });
  }
  if (e instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const i of e.issues) fieldErrors[i.path.join('.') || '_'] = i.message;
    return NextResponse.json({ code: 'VALIDATION_FAILED', message: 'Some fields are invalid', fieldErrors, requestId }, { status: 422, headers: { 'x-request-id': requestId } });
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === 'P2023' || e.code === 'P2025')) {
    return NextResponse.json({ code: 'NOT_FOUND', message: 'Not found', fieldErrors: null, requestId }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    return NextResponse.json({ code: 'CONFLICT', message: 'This record already exists', fieldErrors: null, requestId }, { status: 409 });
  }
  console.error(JSON.stringify({ level: 'error', requestId, msg: e instanceof Error ? e.message : String(e) }));
  return NextResponse.json({ code: 'INTERNAL', message: 'Something went wrong. Try again; if it persists, share the request ID.', fieldErrors: null, requestId }, { status: 500, headers: { 'x-request-id': requestId } });
}

/** CSRF defence for cookie-authenticated mutations: same-origin Origin header required. */
export function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  const host = (trustProxy() && req.headers.get('x-forwarded-host')) || req.headers.get('host');
  if (!origin || !host) throw new AppError('CSRF', 'Missing origin', 403);
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    throw new AppError('CSRF', 'Bad origin', 403);
  }
  if (o.host !== host) throw new AppError('CSRF', 'Cross-site request blocked', 403);
}

type Handler = (c: ApiCtx, params: Record<string, string>) => Promise<Response | unknown>;

/**
 * opts.rate: [max, windowSeconds] per user for expensive operations (solver, agent, reconciliation).
 * Every mutation also shares a general per-user budget so a script cannot hammer the API.
 */
export function route(opts: { roles?: Role[]; mutate?: boolean; rate?: [number, number] }, handler: Handler) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    const rid = req.headers.get('x-request-id');
    const requestId = rid && /^[\w-]{1,64}$/.test(rid) ? rid : randomUUID();
    const t0 = Date.now();
    const path = req.nextUrl.pathname;
    try {
      if (opts.mutate) assertSameOrigin(req);
      const session = await requireSession(opts.roles);
      const params = ctx?.params ? await ctx.params : {};
      if (params.id !== undefined && !UUID.test(params.id)) throw new AppError('NOT_FOUND', 'Not found', 404);
      if (opts.mutate) rateLimit(`m:${session.userId}`, 120, 60_000);
      if (opts.rate) rateLimit(`r:${session.userId}:${path.replace(/[0-9a-f-]{36}/gi, ':id')}`, opts.rate[0], opts.rate[1] * 1000);
      const out = await handler({ session, requestId, req }, params);
      const ms = Date.now() - t0;
      if (ms > SLOW_MS) console.warn(JSON.stringify({ level: 'warn', msg: 'slow_request', requestId, method: req.method, path, ms }));
      if (out instanceof Response) {
        out.headers.set('x-request-id', requestId);
        return out;
      }
      return NextResponse.json(out ?? { ok: true }, { headers: { 'x-request-id': requestId } });
    } catch (e) {
      return errorResponse(e, requestId);
    }
  };
}

export async function jsonBody<T>(req: NextRequest, schema: ZodType<T>, maxBytes = MAX_JSON): Promise<T> {
  const ct = req.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'Send JSON', 415);
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE', 'Request too large', 413);
  const text = await req.text();
  if (text.length > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE', 'Request too large', 413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new AppError('BAD_JSON', 'Malformed JSON', 400);
  }
  return schema.parse(raw);
}
