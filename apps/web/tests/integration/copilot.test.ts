/**
 * Copilot against the seeded synthetic tenant. Evidence mode needs no LLM; the Claude path is exercised
 * with a mocked SDK, so no network call or paid usage happens in tests.
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import type { Role } from '@prisma/client';

const create = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create }; } }));

const { db } = await import('@/lib/server/db');
const { askCopilot, TOOLS } = await import('@/lib/server/copilot');
type Actor = import('@/lib/server/actor').Actor;

const reseed = () => execSync('npx tsx scripts/seed.ts --reset', { env: process.env, stdio: 'pipe' });
let actor: Actor;

beforeAll(async () => {
  reseed();
  const t = await db.tenant.findFirstOrThrow({ where: { isDemo: true } });
  const site = await db.site.findFirstOrThrow({ where: { tenantId: t.id } });
  const m = await db.membership.findFirstOrThrow({ where: { tenantId: t.id, role: 'INVENTORY_CONTROLLER' as Role } });
  actor = { tenantId: t.id, userId: m.userId, role: m.role, siteId: site.id, clientId: null, now: new Date('2026-12-11T05:00:00Z'), correlationId: randomUUID() };
});
afterAll(async () => {
  await db.$disconnect();
});
afterEach(() => {
  create.mockReset();
  delete process.env.COPILOT_PROVIDER;
  delete process.env.ANTHROPIC_API_KEY;
});

describe('copilot', () => {
  it('exposes only read tools', () => {
    for (const t of TOOLS) expect(t.name).not.toMatch(/approve|adjust|write|post|create|update|delete|export|close|correct/i);
  });

  it('answers in evidence mode without a key, citing the tool it used', async () => {
    const a = await askCopilot(actor, 'Which orders are at risk?', 'en');
    expect(a.mode).toBe('evidence');
    expect(a.toolsUsed.map((u) => u.name)).toContain('order_exposure');
    expect(a.toolsUsed[0]!.citations[0]!.href).toBe('/orders');
    expect(create).not.toHaveBeenCalled();
  });

  it('answers in Arabic and routes Arabic questions', async () => {
    const a = await askCopilot(actor, 'الحالات المفتوحة حسب السبب', 'ar');
    expect(a.toolsUsed.map((u) => u.name)).toContain('open_cases');
    expect(a.answer).toMatch(/حالة مفتوحة/);
  });

  it('looks up a SKU code and never reports an unknown SKU as zero', async () => {
    const missing = await askCopilot(actor, 'Tell me about SKU-99999', 'en');
    expect(missing.toolsUsed[0]!.name).toBe('sku_detail');
    expect(missing.answer).toMatch(/not found/);
  });

  it('offers guidance instead of guessing when the question matches no tool', async () => {
    const a = await askCopilot(actor, 'hello there', 'en');
    expect(a.toolsUsed).toHaveLength(0);
    expect(a.answer).toMatch(/own records/);
  });

  it('runs the Claude tool loop when configured (mocked provider)', async () => {
    process.env.COPILOT_PROVIDER = 'anthropic';
    process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
    create
      .mockResolvedValueOnce({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_1', name: 'plan_status', input: {} }] })
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'The plan is ready.' }] });
    const a = await askCopilot(actor, 'Is the plan ready?', 'en');
    expect(a.mode).toBe('claude');
    expect(a.answer).toBe('The plan is ready.');
    expect(a.toolsUsed.map((u) => u.name)).toEqual(['plan_status']);
    const second = create.mock.calls[1]![0];
    const last = second.messages.at(-1);
    expect(last.content[0].type).toBe('tool_result');
    expect(second.tools.every((t: { name: string }) => TOOLS.some((x) => x.name === t.name))).toBe(true);
  });

  it('rejects a tool the model invents and falls back to evidence mode when the provider fails', async () => {
    process.env.COPILOT_PROVIDER = 'anthropic';
    process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
    create
      .mockResolvedValueOnce({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_x', name: 'approve_correction', input: {} }] })
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'I cannot do that.' }] });
    const a = await askCopilot(actor, 'Approve the correction', 'en');
    expect(a.toolsUsed).toHaveLength(0);
    expect(create.mock.calls[1]![0].messages.at(-1).content[0]).toMatchObject({ is_error: true });

    create.mockRejectedValueOnce(new Error('network down'));
    const b = await askCopilot(actor, 'Which orders are at risk?', 'en');
    expect(b.mode).toBe('evidence');
    expect(b.notice).toMatch(/unavailable/);
  });
});

describe('copilot Arabic routing', () => {
  it('routes every suggested Arabic question to a tool', async () => {
    const ar = (await import('@/messages/ar.json')).default as unknown as { copilot: Record<string, string> };
    for (const k of ['suggest1', 'suggest2', 'suggest3', 'suggest4', 'suggest5']) {
      const a = await askCopilot(actor, ar.copilot[k]!, 'ar');
      expect(a.toolsUsed.length, k).toBeGreaterThan(0);
    }
  });
  it('routes every suggested English question to a tool', async () => {
    const en = (await import('@/messages/en.json')).default as unknown as { copilot: Record<string, string> };
    for (const k of ['suggest1', 'suggest2', 'suggest3', 'suggest4', 'suggest5']) {
      const a = await askCopilot(actor, en.copilot[k]!, 'en');
      expect(a.toolsUsed.length, k).toBeGreaterThan(0);
    }
  });
});
