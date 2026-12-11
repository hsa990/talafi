'use client';
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public fieldErrors: Record<string, string> | null, public requestId: string | null) {
    super(message);
  }
}
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<T> {
  const r = await fetch(path, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  if (!r.ok) {
    let j: { code?: string; message?: string; fieldErrors?: Record<string, string> | null; requestId?: string } = {};
    try {
      j = await r.json();
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(j.code ?? 'HTTP_' + r.status, j.message ?? r.statusText, r.status, j.fieldErrors ?? null, j.requestId ?? r.headers.get('x-request-id'));
  }
  if (opts.raw) return r as unknown as T;
  const ct = r.headers.get('content-type') ?? '';
  return (ct.includes('json') ? r.json() : r.text()) as Promise<T>;
}
export const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Localised message for an API error: uses `apiError.<code>` when translated, else the server's message. */
export function errText(t: (k: string, p?: Record<string, string | number>) => string, x: unknown): string {
  if (x instanceof ApiError) {
    const k = `apiError.${x.code}`;
    const v = t(k);
    return v === k ? x.message : v;
  }
  return t('common.networkError');
}
