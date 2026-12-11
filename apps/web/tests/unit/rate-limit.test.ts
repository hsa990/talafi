import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set() {}, delete() {} }) }));

const { rateLimit } = await import('@/lib/server/api');

describe('rateLimit', () => {
  it('allows up to max in the window, then refuses with 429 RATE_LIMITED', () => {
    const key = 'u1:agent';
    for (let i = 0; i < 3; i++) expect(() => rateLimit(key, 3, 60_000)).not.toThrow();
    try {
      rateLimit(key, 3, 60_000);
      expect.unreachable();
    } catch (e) {
      expect((e as { status: number; code: string }).status).toBe(429);
      expect((e as { code: string }).code).toBe('RATE_LIMITED');
    }
  });

  it('keys are independent and the window slides', () => {
    vi.useFakeTimers();
    rateLimit('u2', 1, 1000);
    expect(() => rateLimit('u3', 1, 1000)).not.toThrow();
    expect(() => rateLimit('u2', 1, 1000)).toThrow();
    vi.advanceTimersByTime(1001);
    expect(() => rateLimit('u2', 1, 1000)).not.toThrow();
    vi.useRealTimers();
  });
});
