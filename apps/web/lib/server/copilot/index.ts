import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { Actor } from '@/lib/server/actor';
import { db } from '@/lib/server/db';
import { getExposure } from '@/lib/server/services/exposure';
import { predictView } from '@/lib/server/services/predict';
import { listCases } from '@/lib/server/services/cases';
import { reconReport } from '@/lib/server/services/report';
import { latestPlan } from '@/lib/server/services/planner';
import type { PlanResult } from '@/lib/domain/planner';
import enMsg from '@/messages/en.json';
import arMsg from '@/messages/ar.json';

/**
 * TALAFI Copilot. Read-only, tenant-scoped tools over the same services the pages use.
 * Two modes:
 *  - evidence (default): a deterministic router picks tools from the question and fills a fixed template. No LLM.
 *  - claude: only when COPILOT_PROVIDER=anthropic and an API key is configured server-side. Claude may call the
 *    same read-only tools and must answer from their results. Nothing it writes changes data; there are no write tools.
 */

type Locale = 'en' | 'ar';
/** `key` is a message key the client translates; `label` is a literal such as a SKU code or case number. */
export interface Citation { href: string; key?: string; label?: string }
export interface ToolOutput { data: unknown; citations: Citation[] }
interface ToolDef {
  name: string;
  description: string;
  input_schema: Anthropic.Tool.InputSchema;
  run: (actor: Actor, input: Record<string, unknown>) => Promise<ToolOutput>;
}

const SKU_RE = /\bSKU-\d{3,6}\b/i;

export const TOOLS: ToolDef[] = [
  {
    name: 'order_exposure',
    description: 'Order lines due in the next 48 hours and whether their stock is verified, at risk, short or unknown. Returns a summary and the at-risk lines.',
    input_schema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 20 } }, additionalProperties: false },
    async run(actor, input) {
      const ex = await getExposure(actor);
      if (!ex.available) return { data: { available: false, reason: ex.reason }, citations: [{ key: 'nav.orders', href: '/orders' }] };
      const skus = new Map((await db.sku.findMany({ where: { tenantId: actor.tenantId, id: { in: ex.rows.map((r) => r.skuId) } }, select: { id: true, code: true } })).map((s) => [s.id, s.code]));
      const lim = Number(input.limit ?? 8);
      const risky = ex.rows.filter((r) => ['CONFIRMED_SHORT', 'PICK_LOCATION_SHORT', 'POSSIBLE_EXPOSURE', 'UNKNOWN'].includes(r.state)).slice(0, lim);
      return {
        data: { summary: ex.summary, atRisk: risky.map((r) => ({ order: r.orderNo, line: r.lineNo, sku: skus.get(r.skuId) ?? '?', qty: r.qty, state: r.state, shortQty: r.shortQty, pickStartAt: r.pickStartAt })) },
        citations: [{ key: 'nav.orders', href: '/orders' }],
      };
    },
  },
  {
    name: 'risk_ranking',
    description: 'Top SKU-locations ranked by the persisted risk model, with drivers and the observed test rate for each score band. Scores are a ranking signal, not probabilities.',
    input_schema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 20 } }, additionalProperties: false },
    async run(actor, input) {
      const v = await predictView(actor);
      const lim = Number(input.limit ?? 5);
      return {
        data: { asOf: v.asOf, modelVersion: v.modelVersion, synthetic: true, top: v.rows.slice(0, lim).map((r) => ({ rank: r.rank, sku: r.skuCode, location: r.locationCode, score: Math.round(r.score * 1000) / 1000, observedInTest: r.band?.observed ?? null, drivers: r.drivers, issues: r.issues })) },
        citations: [{ key: 'nav.predict', href: '/predict' }],
      };
    },
  },
  {
    name: 'open_cases',
    description: 'Open exception cases grouped by likely root cause, with state and age. Causes come from deterministic checks; UNEXPLAINED means no check matched.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    async run(actor) {
      const cases = await listCases(actor, { state: 'open' });
      const byCause: Record<string, number> = {};
      for (const c of cases) byCause[c.rootCauseCode ?? 'NOT_YET_TRACED'] = (byCause[c.rootCauseCode ?? 'NOT_YET_TRACED'] ?? 0) + 1;
      return {
        data: { open: cases.length, byCause, oldest: cases.slice().sort((a, b) => b.ageHours - a.ageHours).slice(0, 5).map((c) => ({ caseNo: c.caseNo, sku: c.skuCode, state: c.state, cause: c.rootCauseCode, ageHours: c.ageHours })) },
        citations: [{ key: 'nav.exceptions', href: '/exceptions' }],
      };
    },
  },
  {
    name: 'reconciliation_summary',
    description: 'Latest daily ERP vs WMS reconciliation: SKU counts by classification and shelf disagreements. Non-comparable rows are never counted as matched.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    async run(actor) {
      const r = await reconReport(actor);
      if (!r) return { data: { available: false }, citations: [{ key: 'nav.reconciliation', href: '/reconciliation' }] };
      const byClass: Record<string, number> = {};
      for (const x of r.rows) byClass[x.classification] = (byClass[x.classification] ?? 0) + 1;
      return {
        data: { cutoffAt: r.run.cutoffAt, compared: r.rows.length, byClass, shelfMismatch: r.rows.filter((x) => x.physicalState === 'MISMATCH').length, topDiscrepancies: r.rows.filter((x) => x.classification !== 'MATCHED').slice(0, 5).map((x) => ({ sku: x.skuCode, erp: x.erp, wms: x.wms, classification: x.classification, case: x.caseNo })) },
        citations: [{ key: 'nav.reconciliation', href: '/reconciliation' }],
      };
    },
  },
  {
    name: 'plan_status',
    description: 'The latest verification plan: solver, budget, how many at-risk order lines it covers, and the largest-gap baseline.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    async run(actor) {
      const p = await latestPlan(actor.tenantId);
      if (!p) return { data: { available: false }, citations: [{ key: 'nav.priority', href: '/priority' }] };
      const res = p.result as unknown as PlanResult & { comparison?: { largestGap?: { coveredLines: number } } };
      return {
        data: { status: p.status, solver: p.solver, solverStatus: p.solverStatus, budgetMins: p.budgetMins, tasks: res.schedule?.length ?? null, coveredLines: res.coveredLineIds?.length ?? null, totalLines: res.totalLines ?? null, largestGapBaseline: res.comparison?.largestGap?.coveredLines ?? null },
        citations: [{ key: 'nav.priority', href: '/priority' }],
      };
    },
  },
  {
    name: 'sku_detail',
    description: 'One SKU by code (for example SKU-70022): reconciliation row, risk rank and its order lines.',
    input_schema: { type: 'object', properties: { sku: { type: 'string', pattern: '^SKU-\\d{3,6}$' } }, required: ['sku'], additionalProperties: false },
    async run(actor, input) {
      const code = String(input.sku ?? '').toUpperCase();
      const sku = await db.sku.findFirst({ where: { tenantId: actor.tenantId, code }, select: { id: true, code: true, name: true, nameAr: true } });
      if (!sku) return { data: { found: false, sku: code }, citations: [] };
      const [recon, pred, ex] = await Promise.all([reconReport(actor), predictView(actor), getExposure(actor)]);
      const row = recon?.rows.find((x) => x.skuId === sku.id) ?? null;
      return {
        data: {
          found: true,
          sku: sku.code,
          name: sku.name,
          nameAr: sku.nameAr,
          records: row && { erp: row.erp, wms: row.wms, physical: row.physical, classification: row.classification, physicalState: row.physicalState, case: row.caseNo },
          risk: pred.rows.filter((r) => r.skuCode === sku.code).map((r) => ({ rank: r.rank, of: pred.rows.length, location: r.locationCode, score: Math.round(r.score * 1000) / 1000, observedInTest: r.band?.observed ?? null })),
          orderLines: ex.rows.filter((r) => r.skuId === sku.id).map((r) => ({ order: r.orderNo, qty: r.qty, state: r.state, shortQty: r.shortQty })),
        },
        citations: [{ key: 'nav.predict', href: '/predict' }, { key: 'nav.orders', href: '/orders' }, ...(row?.caseId ? [{ label: row.caseNo ?? undefined, key: row.caseNo ? undefined : 'nav.exceptions', href: `/exceptions/${row.caseId}` }] : [])],
      };
    },
  },
];
const byName = new Map(TOOLS.map((t) => [t.name, t]));

export interface CopilotAnswer {
  mode: 'evidence' | 'claude';
  answer: string;
  toolsUsed: { name: string; citations: Citation[] }[];
  notice: string | null;
}

export function claudeConfigured() {
  return process.env.COPILOT_PROVIDER === 'anthropic' && !!process.env.ANTHROPIC_API_KEY;
}

/* ───────────── evidence mode ───────────── */

const INTENTS: { tool: string; words: RegExp }[] = [
  { tool: 'order_exposure', words: /order|ship|short|exposure|dispatch|line|طلب|شحن|ناقص|انكشاف|بند/i },
  { tool: 'risk_ranking', words: /risk|model|predict|score|likely|wrong|top|خطر|خطور|مخاطر|نموذج|تنبؤ|درجة|خطأ/i },
  { tool: 'open_cases', words: /case|cause|exception|root|investigat|حالة|حالات|سبب|استثناء|تحقيق/i },
  { tool: 'reconciliation_summary', words: /reconcil|erp|wms|match|report|daily|مطابقة|تقرير|يومي|تطابق/i },
  { tool: 'plan_status', words: /plan|count|budget|optimi|minutes|خطة|عدّ|عد |ميزانية|تحسين|دقائق/i },
];

const tr = (l: Locale, en: string, ar: string) => (l === 'ar' ? ar : en);
type Dict = Record<string, Record<string, string>>;
/** Human labels for stored codes, from the same EN/AR message files the pages use. */
function lab(l: Locale, group: 'line' | 'class' | 'phys' | 'plan' | 'cause', code: string | null | undefined): string {
  if (!code) return '—';
  const m = (l === 'ar' ? arMsg : enMsg) as unknown as { enum: Dict; cause: Record<string, string>; cases: Record<string, string> };
  if (group === 'cause') return code === 'NOT_YET_TRACED' ? m.cases.causeNone ?? code : m.cause[code] ?? code;
  return m.enum[group]?.[code] ?? code;
}
/** Keeps IDs, SKUs and scores left-to-right inside Arabic sentences (Unicode isolates). */
const iso = (l: Locale, x: string) => (l === 'ar' ? `\u2066${x}\u2069` : x);
const n = (x: unknown) => (typeof x === 'number' ? x.toLocaleString('en-GB') : '—');

function render(l: Locale, tool: string, d: Record<string, any>): string {
  switch (tool) {
    case 'order_exposure': {
      if (d.available === false) return tr(l, 'Order exposure is unavailable: no reconciliation run or orders file yet.', 'انكشاف الطلبات غير متاح: لا يوجد تشغيل مطابقة أو ملف طلبات بعد.');
      const s = d.summary;
      const head = tr(l, `${n(s.lines)} order lines are due in the next 48 hours. ${n(s.atRiskLines)} are at risk: ${n(s.confirmedShortLines)} confirmed short (${n(s.confirmedShortUnits)} units), ${n(s.possibleExposureLines)} possibly exposed, ${n(s.unknownLines)} unknown. ${n(s.readyVerifiedLines)} are ready and verified.`, `${n(s.lines)} بند طلب مستحق خلال 48 ساعة، منها ${n(s.atRiskLines)} معرّضة للخطر: ${n(s.confirmedShortLines)} ناقصة مؤكدة (${n(s.confirmedShortUnits)} وحدة)، و${n(s.possibleExposureLines)} انكشاف محتمل، و${n(s.unknownLines)} غير معروفة. و${n(s.readyVerifiedLines)} جاهزة ومُتحقق منها.`);
      const rows = (d.atRisk as { order: string; sku: string; qty: number; state: string; shortQty: number }[]).slice(0, 5).map((r) => `• ${iso(l, `${r.order} · ${r.sku} · ${r.qty}`)} · ${lab(l, 'line', r.state)}${r.shortQty ? ` (${iso(l, `−${r.shortQty}`)})` : ''}`);
      return [head, ...rows].join('\n');
    }
    case 'risk_ranking': {
      const top = d.top as { rank: number; sku: string; location: string; score: number; observedInTest: number | null }[];
      if (!top.length) return tr(l, 'No persisted risk ranking yet.', 'لا يوجد ترتيب مخاطر محفوظ بعد.');
      return [
        tr(l, `Top positions by the risk model (${d.modelVersion}, synthetic training). Scores rank; the observed rate in testing is shown beside each.`, `أعلى المواقع حسب نموذج المخاطر (${d.modelVersion}، تدريب اصطناعي). الدرجات للترتيب، ويظهر المعدّل المرصود في الاختبار بجانب كل منها.`),
        ...top.map((r) => `• ${iso(l, `#${r.rank} ${r.sku} @ ${r.location} · ${r.score}`)}${r.observedInTest !== null ? ` · ${tr(l, 'observed', 'مرصود')} ${Math.round(r.observedInTest * 1000) / 10}%` : ''}`),
      ].join('\n');
    }
    case 'open_cases': {
      const causes = Object.entries(d.byCause as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${lab(l, 'cause', k)} ${v}`).join(' · ');
      return tr(l, `${n(d.open)} open cases. By likely cause: ${causes || 'none'}.`, `${n(d.open)} حالة مفتوحة. حسب السبب المرجح: ${causes || 'لا يوجد'}.`);
    }
    case 'reconciliation_summary': {
      if (d.available === false) return tr(l, 'No reconciliation run yet.', 'لا يوجد تشغيل مطابقة بعد.');
      const cls = Object.entries(d.byClass as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${lab(l, 'class', k)} ${v}`).join(' · ');
      return tr(l, `Latest reconciliation compared ${n(d.compared)} SKUs: ${cls}. Shelf disagrees with WMS on ${n(d.shelfMismatch)}.`, `قارنت آخر مطابقة ${n(d.compared)} صنفًا: ${cls}. ويختلف الرف عن WMS في ${n(d.shelfMismatch)}.`);
    }
    case 'plan_status': {
      if (d.available === false) return tr(l, 'No verification plan yet. A controller can generate one on the plan page.', 'لا توجد خطة تحقق بعد، ويمكن لمراقب المخزون إنشاؤها من صفحة الخطة.');
      return tr(l, `Latest plan (${lab(l, 'plan', d.status)}, ${d.solver} ${d.solverStatus}): ${n(d.tasks)} counts in ${n(d.budgetMins)} minutes cover ${n(d.coveredLines)} of ${n(d.totalLines)} at-risk lines. Largest-gap-first would cover ${n(d.largestGapBaseline)}.`, `آخر خطة (${lab(l, 'plan', d.status)}، ${d.solver} ${d.solverStatus}): ${n(d.tasks)} عملية عدّ في ${n(d.budgetMins)} دقيقة تغطي ${n(d.coveredLines)} من ${n(d.totalLines)} بندًا معرّضًا للخطر، بينما تغطي قاعدة الفرق الأكبر أولًا ${n(d.largestGapBaseline)}.`);
    }
    case 'sku_detail': {
      if (!d.found) return tr(l, `${d.sku} was not found in this site.`, `لم يُعثر على ${d.sku} في هذا الموقع.`);
      const rec = d.records ? tr(l, `ERP ${n(d.records.erp)}, WMS ${n(d.records.wms)}, shelf ${d.records.physical ?? '—'} (${lab(l, 'class', d.records.classification)}, ${lab(l, 'phys', d.records.physicalState)}).`, `ERP ${n(d.records.erp)}، وWMS ${n(d.records.wms)}، والرف ${d.records.physical ?? '—'} (${lab(l, 'class', d.records.classification)}، ${lab(l, 'phys', d.records.physicalState)}).`) : '';
      const risk = (d.risk as { rank: number; of: number; location: string }[]).map((r) => tr(l, `risk rank ${r.rank} of ${r.of} at ${r.location}`, `ترتيب المخاطر ${r.rank} من ${r.of} في ${iso(l, r.location)}`)).join('; ');
      const lines = (d.orderLines as { order: string; qty: number; state: string }[]).map((x) => `${iso(l, `${x.order} ${x.qty}`)} ${lab(l, 'line', x.state)}`).join(' · ');
      return [`${iso(l, d.sku)} · ${l === 'ar' ? d.nameAr : d.name}`, rec, risk, lines && `${tr(l, 'Order lines', 'بنود الطلبات')}: ${lines}`].filter(Boolean).join('\n');
    }
  }
  return '';
}

async function evidenceAnswer(actor: Actor, question: string, l: Locale): Promise<CopilotAnswer> {
  const sku = question.match(SKU_RE)?.[0];
  const picks = sku ? ['sku_detail'] : INTENTS.filter((i) => i.words.test(question)).map((i) => i.tool).slice(0, 2);
  if (!picks.length) {
    return {
      mode: 'evidence',
      answer: tr(l, 'I answer from TALAFI’s own records. Ask about at-risk orders, the risk ranking, open cases by cause, the daily reconciliation, the verification plan, or a SKU code such as SKU-70022.', 'أجيب من سجلات تلافي نفسها. اسأل عن الطلبات المعرّضة للخطر، أو ترتيب المخاطر، أو الحالات المفتوحة حسب السبب، أو المطابقة اليومية، أو خطة التحقق، أو رمز صنف مثل SKU-70022.'),
      toolsUsed: [],
      notice: null,
    };
  }
  const parts: string[] = [];
  const used: CopilotAnswer['toolsUsed'] = [];
  for (const name of picks) {
    const t = byName.get(name)!;
    const out = await t.run(actor, sku ? { sku } : {});
    parts.push(render(l, name, out.data as Record<string, unknown>));
    used.push({ name, citations: out.citations });
  }
  return { mode: 'evidence', answer: parts.join('\n\n'), toolsUsed: used, notice: null };
}

/* ───────────── claude mode (opt-in, server-side key only) ───────────── */

const SYSTEM = `You are TALAFI Copilot inside a warehouse inventory-assurance product.
Answer only from the results of the tools you call. If the tools do not contain the answer, say what is missing.
You cannot change any data: there are no write tools. Never suggest that a record was corrected, approved or shipped unless a tool result says so.
Unknown, missing or non-comparable values are not zero. Risk scores rank positions; they are not probabilities.
All data in this deployment is synthetic. Keep answers short and plain. Reply in the user's language (English or Saudi business Arabic).`;

async function claudeAnswer(actor: Actor, question: string, l: Locale): Promise<CopilotAnswer> {
  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });
  const tools: Anthropic.Tool[] = TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: `${question}\n\n(locale: ${l})` }];
  const used: CopilotAnswer['toolsUsed'] = [];
  for (let turn = 0; turn < 5; turn++) {
    const res = await client.messages.create({ model: process.env.COPILOT_MODEL || 'claude-opus-5-5', max_tokens: 4000, system: SYSTEM, tools, messages, output_config: { effort: 'low' } });
    if (res.stop_reason === 'refusal') return { mode: 'claude', answer: tr(l, 'The model declined this question.', 'رفض النموذج الإجابة عن هذا السؤال.'), toolsUsed: used, notice: null };
    if (res.stop_reason !== 'tool_use') {
      const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
      return { mode: 'claude', answer: text, toolsUsed: used, notice: null };
    }
    messages.push({ role: 'assistant', content: res.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const b of res.content) {
      if (b.type !== 'tool_use') continue;
      const t = byName.get(b.name);
      if (!t) {
        results.push({ type: 'tool_result', tool_use_id: b.id, content: 'Unknown tool', is_error: true });
        continue;
      }
      try {
        const out = await t.run(actor, (b.input ?? {}) as Record<string, unknown>);
        used.push({ name: t.name, citations: out.citations });
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out.data) });
      } catch (e) {
        results.push({ type: 'tool_result', tool_use_id: b.id, content: e instanceof Error ? e.message : 'Tool failed', is_error: true });
      }
    }
    messages.push({ role: 'user', content: results });
  }
  return { mode: 'claude', answer: tr(l, 'Stopped after five tool rounds without a final answer.', 'توقف بعد خمس جولات أدوات دون إجابة نهائية.'), toolsUsed: used, notice: null };
}

/** Claude when configured; evidence mode otherwise, and as the fallback whenever the provider fails. */
export async function askCopilot(actor: Actor, question: string, l: Locale, prefer: 'auto' | 'evidence' = 'auto'): Promise<CopilotAnswer> {
  if (prefer === 'auto' && claudeConfigured()) {
    try {
      return await claudeAnswer(actor, question, l);
    } catch (e) {
      const out = await evidenceAnswer(actor, question, l);
      console.warn(JSON.stringify({ level: 'warn', msg: 'copilot_provider_failed', error: e instanceof Error ? e.name : 'unknown' }));
      return { ...out, notice: tr(l, 'The language model is unavailable, so this answer comes from evidence mode.', 'النموذج اللغوي غير متاح، لذا جاءت هذه الإجابة من وضع الأدلة.') };
    }
  }
  return evidenceAnswer(actor, question, l);
}
