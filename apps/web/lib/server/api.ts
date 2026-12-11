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

export function errorResponse(e: unknown, requestId: string) {
  if (e instanceof AppError) {
    return NextResponse.json({ code: e.code, message: e.message, fieldErrors: e.fieldErrors ?? null, requestId }, { status: e.status, headers: { 'x-request-id': requestId } });
  }
  if (e instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const i of e.issues) fieldErrors[i.path.join('.') || '_'] = i.message;
    return NextResponse.json({ code: 'VALIDATION_FAILED', message: 'Some fields are invalid', fieldErrors, requestId }, { status: 422, headers: { 'x-request-id': requestId } });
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
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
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

export function route(opts: { roles?: Role[]; mutate?: boolean }, handler: Handler) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    const requestId = req.headers.get('x-request-id')?.slice(0, 64) || randomUUID();
    try {
      if (opts.mutate) assertSameOrigin(req);
      const session = await requireSession(opts.roles);
      const params = ctx?.params ? await ctx.params : {};
      const out = await handler({ session, requestId, req }, params);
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
