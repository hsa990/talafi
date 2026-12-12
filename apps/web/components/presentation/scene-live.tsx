'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CircleDashed, Loader2, Lock, ShieldCheck, Smartphone, UserCheck, X } from 'lucide-react';
import { EASE, Num, Provenance, useScene } from './kit';
import { ui } from '@/lib/presentation/content';

export type WalkStep = 'risk' | 'plan' | 'count' | 'investigate' | 'correct';
export const SUBSTEP_SERVER: WalkStep[] = ['risk', 'risk', 'risk', 'plan', 'plan', 'plan', 'count', 'count', 'investigate', 'correct', 'correct'];
export interface WalkState {
  mode: 'live' | 'replay';
  results: Partial<Record<WalkStep, any>>;
  busy: WalkStep | null;
  error: string | null;
  capturedAt: string | null;
}

const L = {
  en: {
    steps: ['Model output', 'Risk factors and limits', 'Order lines at stake', 'Labour budget', 'Optimiser plan', 'Against a simple policy', 'Blind count on the floor', 'Discrepancy confirmed', 'Root-cause evidence', 'Supervisor approval', 'Exposure after action'],
    phases: ['Detect', 'Plan', 'Verify', 'Investigate', 'Act'],
    states: ['Risk detected', 'Discrepancy confirmed', 'Intervention approved', 'Remaining shortage', 'Fulfilment confirmed'],
    live: 'Live · synthetic demo tenant',
    replay: 'Replay · recorded',
    waiting: 'Running on the server…',
    failed: 'The live server did not answer. Press M to show the recorded replay.',
    recordsAgree: 'Records agree',
    shelf: 'Shelf',
    rank: 'Rank',
    of: 'of',
    score: 'Model score',
    band: 'In held-out tests, {pct}% of positions scored {bin} really had a difference.',
    drivers: 'Why the model raised it',
    limits: 'What it cannot tell you',
    lim1: 'Logistic regression trained on synthetic history; it ranks risk, it does not prove a gap.',
    lim2: 'Held-out PR-AUC {m} against {b} for the ERP–WMS gap rule.',
    lim3: 'Count history has no book quantity yet, which weakens the labels.',
    feat: { days_since_last_count: 'Days since the last count', pick_units_30d: 'Units picked in 30 days', recent_negative_adjustments: 'Recent negative adjustments', erp_wms_gap: 'ERP–WMS gap', pending_postings: 'Pending postings' } as Record<string, string>,
    line: 'Order line',
    qty: 'Qty',
    pick: 'Pick',
    cum: 'Cumulative',
    onPaper: 'On paper all three are covered: {demand} needed, {rec} recorded.',
    budget: 'Counting minutes',
    operators: 'Operators on shift',
    candidates: 'Positions that could be counted',
    reach: 'reach truck',
    solver: 'Solver',
    tasks: 'Counts chosen',
    minutes: 'Minutes used',
    covered: 'At-risk lines covered',
    walkTask: '{loc} is in the plan: {who}, from minute {start}, {mins} min.',
    safety: 'Excluded for safety or access: {n}',
    vs: 'Same inputs, same minutes',
    ours: 'Order-aware plan',
    simple: 'Largest gap first',
    phoneTitle: 'What {who} sees',
    noExpected: 'No expected quantity is shown',
    entered: 'Counted',
    checks: { PPE_WORN: 'PPE worn', AREA_CLEAR: 'Area clear', EQUIPMENT_INSPECTED: 'Equipment inspected', QUALIFIED_OPERATOR: 'Qualified operator', ACCESS_WINDOW_CONFIRMED: 'Access window', SPOTTER_PRESENT: 'Spotter present' } as Record<string, string>,
    recorded: 'Recorded at count',
    observed: 'Observed',
    diff: 'Difference',
    lineStates: { READY_VERIFIED: 'Ready, verified', CONFIRMED_SHORT: 'Short', UNVERIFIED: 'Not yet verified', PICK_LOCATION_SHORT: 'Short at pick face', POSSIBLE_EXPOSURE: 'Possible exposure' } as Record<string, string>,
    shortBy: 'short {n}',
    checked: 'Checked',
    matched: 'matched',
    notMatched: 'not matched',
    causes: { POSTING_DELAY: 'Posting delay', DUPLICATE_POSTING: 'Duplicate posting', UNRECORDED_DAMAGE: 'Unrecorded damage', WRONG_LOCATION: 'Wrong location', RECEIVING_DISCREPANCY: 'Receiving discrepancy', RETURNS_NOT_BOOKED: 'Return not booked', PICK_QUANTITY_ERROR: 'Pick quantity error', UNEXPLAINED: 'Unexplained', POSTING_OVERDUE: 'Overdue posting' } as Record<string, string>,
    verdict: 'Verdict',
    unexplained: 'No known cause matches. TALAFI says so instead of guessing.',
    missing: 'Missing evidence',
    miss: { EVENT_HISTORY_FOR_WINDOW: 'Event history for the window', FRESH_BLIND_COUNT: 'A fresh blind count', PICKER_CONFIRMATION: 'Picker confirmation' } as Record<string, string>,
    proposed: 'Proposed',
    approved: 'Approved',
    correction: 'WMS correction at {loc}',
    instruction: 'Exported as an instruction. Source writes: {n}.',
    decision: '{order}: client decision required, {n} unit short',
    protected: 'Lines protected',
    stillShort: 'Still short',
    units: 'units',
    noStock: 'Correcting a record does not create stock.',
    notYet: 'Not yet: fulfilment is confirmed only at dispatch.',
  },
  ar: {
    steps: ['مخرجات النموذج', 'عوامل الخطر وحدود النموذج', 'بنود الطلبات المعرّضة', 'ميزانية العمالة', 'خطة المحسِّن', 'مقارنة بسياسة بسيطة', 'العدّ الأعمى في الموقع', 'تأكيد الفرق', 'أدلة السبب الجذري', 'اعتماد المشرف', 'الانكشاف بعد الإجراء'],
    phases: ['الرصد', 'التخطيط', 'التحقق', 'التحقيق', 'الإجراء'],
    states: ['رُصد خطر', 'تأكد الفرق', 'اعتُمد الإجراء', 'نقص متبقٍ', 'تأكد التنفيذ'],
    live: 'مباشر · منشأة تجريبية اصطناعية',
    replay: 'إعادة عرض · مسجّلة',
    waiting: 'جارٍ التنفيذ على الخادم…',
    failed: 'لم يستجب الخادم المباشر. اضغط M لعرض النسخة المسجّلة.',
    recordsAgree: 'السجلات متطابقة',
    shelf: 'الرف',
    rank: 'الترتيب',
    of: 'من',
    score: 'درجة النموذج',
    band: 'في الاختبارات المعزولة، {pct}% من المواقع التي حصلت على {bin} كان فيها فرق فعلًا.',
    drivers: 'لماذا رفعه النموذج',
    limits: 'ما لا يستطيع النموذج إخبارك به',
    lim1: 'انحدار لوجستي مدرّب على تاريخ اصطناعي؛ يرتّب الخطر ولا يثبت الفرق.',
    lim2: 'PR-AUC في الاختبار المعزول {m} مقابل {b} لقاعدة فرق ERP–WMS.',
    lim3: 'سجل العدّ لا يتضمن الكمية الدفترية بعد، مما يُضعف التسميات.',
    feat: { days_since_last_count: 'أيام منذ آخر عدّ', pick_units_30d: 'وحدات مُلتقطة خلال 30 يومًا', recent_negative_adjustments: 'تسويات سالبة حديثة', erp_wms_gap: 'فرق ERP–WMS', pending_postings: 'ترحيلات معلّقة' } as Record<string, string>,
    line: 'بند الطلب',
    qty: 'الكمية',
    pick: 'الالتقاط',
    cum: 'التراكمي',
    onPaper: 'على الورق البنود الثلاثة مغطاة: المطلوب {demand} والمسجّل {rec}.',
    budget: 'دقائق العدّ',
    operators: 'مشغلو العدّ في الوردية',
    candidates: 'مواقع يمكن عدّها',
    reach: 'رافعة ريتش',
    solver: 'المحلّل',
    tasks: 'عمليات العدّ المختارة',
    minutes: 'الدقائق المستخدمة',
    covered: 'البنود المعرّضة المغطاة',
    walkTask: '{loc} ضمن الخطة: {who}، من الدقيقة {start}، لمدة {mins} دقيقة.',
    safety: 'مستبعد لأسباب السلامة أو الوصول: {n}',
    vs: 'المدخلات نفسها والدقائق نفسها',
    ours: 'خطة مرتبطة بالطلبات',
    simple: 'الأكبر فرقًا أولًا',
    phoneTitle: 'ما يراه {who}',
    noExpected: 'لا تظهر أي كمية متوقعة',
    entered: 'العدد',
    checks: { PPE_WORN: 'معدات الوقاية', AREA_CLEAR: 'المنطقة خالية', EQUIPMENT_INSPECTED: 'فحص المعدة', QUALIFIED_OPERATOR: 'مشغل مؤهل', ACCESS_WINDOW_CONFIRMED: 'نافذة الوصول', SPOTTER_PRESENT: 'وجود مراقب' } as Record<string, string>,
    recorded: 'المسجّل وقت العدّ',
    observed: 'الفعلي',
    diff: 'الفرق',
    lineStates: { READY_VERIFIED: 'جاهز ومتحقق', CONFIRMED_SHORT: 'ناقص', UNVERIFIED: 'لم يُتحقق بعد', PICK_LOCATION_SHORT: 'ناقص في موقع الالتقاط', POSSIBLE_EXPOSURE: 'انكشاف محتمل' } as Record<string, string>,
    shortBy: 'ناقص {n}',
    checked: 'تم الفحص',
    matched: 'مطابق',
    notMatched: 'غير مطابق',
    causes: { POSTING_DELAY: 'تأخر الترحيل', DUPLICATE_POSTING: 'ترحيل مكرر', UNRECORDED_DAMAGE: 'تالف غير مسجّل', WRONG_LOCATION: 'موقع خاطئ', RECEIVING_DISCREPANCY: 'فرق في الاستلام', RETURNS_NOT_BOOKED: 'مرتجع لم يُسجَّل', PICK_QUANTITY_ERROR: 'خطأ في كمية الالتقاط', UNEXPLAINED: 'غير مفسَّر', POSTING_OVERDUE: 'ترحيل متأخر جدًا' } as Record<string, string>,
    verdict: 'النتيجة',
    unexplained: 'لا يطابق أي سبب معروف، ويقولها تلافي بوضوح بدل التخمين.',
    missing: 'الأدلة الناقصة',
    miss: { EVENT_HISTORY_FOR_WINDOW: 'سجل الحركات للفترة', FRESH_BLIND_COUNT: 'عدّ أعمى حديث', PICKER_CONFIRMATION: 'تأكيد المنتقي' } as Record<string, string>,
    proposed: 'اقترحه',
    approved: 'اعتمده',
    correction: 'تصحيح في WMS للموقع {loc}',
    instruction: 'صُدّر كتعليمات. الكتابة في الأنظمة المصدر: {n}.',
    decision: '{order}: يلزم قرار العميل، ينقصه {n} وحدة',
    protected: 'بنود محمية',
    stillShort: 'ما زال ناقصًا',
    units: 'وحدة',
    noStock: 'تصحيح السجل لا يصنع مخزونًا.',
    notYet: 'ليس بعد: يتأكد التنفيذ عند الشحن فقط.',
  },
};

const fmt = (s: string, p: Record<string, string | number | null | undefined>) => s.replace(/\{(\w+)\}/g, (_, k: string) => (p[k] === undefined || p[k] === null ? '—' : String(p[k])));
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' });

export function LiveScene({ step, walk }: { step: number; walk: WalkState }) {
  const { locale, instant } = useScene();
  const l = L[locale];
  const t = ui(locale);
  const server = SUBSTEP_SERVER[step] ?? 'risk';
  const data = walk.results[server];
  const r = walk.results;
  const reached = [!!r.risk, step >= 7 && !!r.count, step >= 9 && !!r.correct, step >= 10 && !!r.correct, false];
  return (
    <div className="absolute inset-0 flex">
      {/* step rail */}
      <aside className="w-[372px] shrink-0 border-e border-[var(--p-line)] px-9 pt-[64px]">
        <p className="text-[19px] font-semibold text-[var(--p-ink3)]">{t('liveTitle')}</p>
        <p className="mt-1 text-[30px] font-extrabold num" dir="ltr">
          {r.risk?.sku?.code ?? 'SKU-70022'}
        </p>
        <ol className="mt-7 flex flex-col gap-[3px]">
          {l.steps.map((s, i) => {
            const st = i < step ? 'done' : i === step ? 'now' : 'next';
            return (
              <li key={s} className={`relative flex items-center gap-3 h-[45px] px-3 rounded-[10px] text-[19px] ${st === 'now' ? 'bg-[var(--p-surface)] font-bold text-[var(--p-ink)]' : st === 'done' ? 'text-[var(--p-ink2)]' : 'text-[var(--p-ink3)]'}`}>
                <span className={`grid place-items-center size-[26px] shrink-0 rounded-full text-[14px] font-bold num ${st === 'done' ? 'bg-[var(--p-jade)] text-[#0B201D]' : st === 'now' ? 'border-2 border-[var(--p-jade-bright)]' : 'border border-[var(--p-line)]'}`}>
                  {st === 'done' ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                {s}
              </li>
            );
          })}
        </ol>
      </aside>
      <section className="relative flex-1 px-[64px] pt-[56px]">
        {/* status strip */}
        <div className="flex items-center justify-between gap-6">
          <ol className="flex items-center gap-2">
            {l.states.map((s, i) => (
              <li key={s} className={`h-10 px-3.5 whitespace-nowrap rounded-full flex items-center gap-2 text-[16px] font-semibold border transition-colors duration-300 ${reached[i] ? (i === 3 ? 'border-[var(--p-amber)] text-[var(--p-amber)]' : 'border-[var(--p-jade-bright)] text-[var(--p-jade-bright)]') : 'border-[var(--p-line)] text-[var(--p-ink3)]'}`}>
                {reached[i] ? <Check className="size-4" aria-hidden /> : <CircleDashed className="size-4" aria-hidden />}
                {s}
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-4 flex items-center gap-3">
          {walk.mode === 'live' ? <Provenance kind="live">{l.live}</Provenance> : <Provenance kind="replay">{l.replay} {walk.capturedAt ? new Date(walk.capturedAt).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : ''}</Provenance>}
          {walk.busy && (
            <span className="inline-flex items-center gap-2 text-[18px] text-[var(--p-ink2)]">
              <Loader2 className="size-5 animate-spin" aria-hidden /> {l.waiting}
            </span>
          )}
        </div>
        {walk.error && !data && <p className="mt-10 text-[26px] text-[var(--p-amber)] max-w-[900px]" role="alert">{l.failed} <span className="text-[var(--p-ink3)] text-[18px] block mt-2">{walk.error}</span></p>}
        <AnimatePresence mode="popLayout" initial={false}>
          {data && (
            <motion.div
              key={step}
              className="absolute start-[64px] end-[64px] top-[190px] bottom-[56px]"
              initial={instant ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={instant ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -10, transition: { duration: 0.18 } }}
              transition={{ duration: 0.38, ease: EASE }}
            >
              <h2 className="text-[46px] font-extrabold leading-tight">{l.steps[step]}</h2>
              <div className="mt-6">
                <StepBody step={step} r={r} l={l} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[16px] bg-[var(--p-surface)] p-7 ${className ?? ''}`}>{children}</div>;
}
function Big({ label, children, tone }: { label: string; children: React.ReactNode; tone?: string }) {
  return (
    <div>
      <p className="text-[19px] text-[var(--p-ink2)]">{label}</p>
      <p className="text-[64px] font-extrabold leading-none mt-2" style={{ color: tone }}>
        {children}
      </p>
    </div>
  );
}
function LineTable({ lines, l, showState = true }: { lines: any[]; l: (typeof L)['en']; showState?: boolean }) {
  return (
    <table className="w-full text-[22px]">
      <thead>
        <tr className="text-[17px] text-[var(--p-ink3)] text-start">
          <th className="text-start font-semibold pb-2">{l.line}</th>
          <th className="text-end font-semibold pb-2">{l.qty}</th>
          <th className="text-end font-semibold pb-2">{l.cum}</th>
          <th className="text-end font-semibold pb-2">{l.pick}</th>
          {showState && <th className="text-end font-semibold pb-2" />}
        </tr>
      </thead>
      <tbody>
        {lines.map((x) => (
          <motion.tr key={x.lineId} layout className="border-t border-[var(--p-line)] h-[60px]">
            <td className="num font-bold" dir="ltr">{x.orderNo}</td>
            <td className="num text-end">{x.qty}</td>
            <td className="num text-end">{x.cumulativeDemand}</td>
            <td className="num text-end" dir="ltr">{timeOf(x.pickStartAt)}</td>
            {showState && (
              <td className="text-end">
                <span className={`inline-flex items-center h-9 px-3 rounded-full text-[17px] font-semibold ${x.state === 'READY_VERIFIED' ? 'bg-[var(--p-jade)]/20 text-[var(--p-jade-bright)]' : x.state === 'CONFIRMED_SHORT' || x.state === 'PICK_LOCATION_SHORT' ? 'bg-[var(--p-danger)]/18 text-[var(--p-danger)]' : 'bg-[var(--p-ink)]/8 text-[var(--p-ink2)]'}`}>
                  {l.lineStates[x.state] ?? x.state}
                  {x.shortQty > 0 ? ` · ${fmt(l.shortBy, { n: x.shortQty })}` : ''}
                </span>
              </td>
            )}
          </motion.tr>
        ))}
      </tbody>
    </table>
  );
}

function StepBody({ step, r, l }: { step: number; r: WalkState['results']; l: (typeof L)['en'] }) {
  const risk = r.risk, plan = r.plan, count = r.count, inv = r.investigate, cor = r.correct;
  switch (step) {
    case 0: {
      const p = risk?.prediction;
      return (
        <div className="grid grid-cols-[1.1fr_1fr] gap-6">
          <Card>
            <div className="flex gap-14">
              <Big label={l.score}>
                <Num value={p?.score ?? null} decimals={2} />
              </Big>
              <Big label={l.rank}>
                <Num value={p?.rank ?? null} />
                <span className="text-[30px] text-[var(--p-ink3)] font-bold"> {l.of} <span className="num">{p?.of}</span></span>
              </Big>
            </div>
            {p?.band && <p className="mt-7 text-[21px] text-[var(--p-ink2)] leading-snug">{fmt(l.band, { pct: Math.round(p.band.observed * 100), bin: p.band.bin })}</p>}
          </Card>
          <Card>
            <p className="text-[19px] text-[var(--p-ink2)]">{l.recordsAgree}</p>
            <div className="mt-4 flex gap-12" dir="ltr">
              {[
                ['ERP', risk?.records?.erp ?? '—', 'var(--p-erp)', ''],
                ['WMS', risk?.records?.wms ?? '—', 'var(--p-wms)', ''],
                [l.shelf, '?', 'var(--p-shelf)', 'text-[var(--p-ink3)]'],
              ].map(([k, v, c, cls]) => (
                <div key={k as string} className="flex flex-col">
                  <span className="text-[20px] font-bold" style={{ color: c as string }}>{k}</span>
                  <span className={`text-[60px] leading-none mt-2 font-extrabold num ${cls}`}>{v}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[19px] text-[var(--p-ink3)] num" dir="ltr">{risk?.model?.version} · {risk?.model?.algorithm}</p>
          </Card>
        </div>
      );
    }
    case 1: {
      const p = risk?.prediction;
      const test = risk?.model?.test;
      const base = test?.baselines?.['ERP-WMS gap']?.pr_auc;
      return (
        <div className="grid grid-cols-2 gap-6">
          <Card>
            <p className="text-[21px] font-bold text-[var(--p-jade-bright)]">{l.drivers}</p>
            <ul className="mt-5 flex flex-col gap-4">
              {(p?.drivers ?? []).map((d: any) => (
                <li key={d.feature} className="flex items-baseline justify-between gap-6 border-b border-[var(--p-line)] pb-3 text-[24px]">
                  <span>{l.feat[d.feature] ?? d.feature}</span>
                  <span className="num font-extrabold text-[34px]">{Math.round(d.value)}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <p className="text-[21px] font-bold text-[var(--p-amber)]">{l.limits}</p>
            <ul className="mt-5 flex flex-col gap-4 text-[21px] leading-snug text-[var(--p-ink2)]">
              <li>{l.lim1}</li>
              <li>{fmt(l.lim2, { m: test?.pr_auc?.toFixed(2), b: base?.toFixed(2) })}</li>
              {(p?.issues ?? []).includes('COUNT_HISTORY_WITHOUT_BOOK_QTY') && <li>{l.lim3}</li>}
            </ul>
          </Card>
        </div>
      );
    }
    case 2: {
      const lines = risk?.lines ?? [];
      const demand = lines.reduce((s: number, x: any) => s + x.qty, 0);
      return (
        <div>
          <Card>
            <LineTable lines={lines} l={l} showState={false} />
          </Card>
          <p className="mt-6 text-[26px] text-[var(--p-ink2)]">{fmt(l.onPaper, { demand, rec: risk?.records?.wms })}</p>
        </div>
      );
    }
    case 3:
      return (
        <div className="grid grid-cols-3 gap-6">
          <Card>
            <Big label={l.budget}>
              <Num value={plan?.budgetMins ?? null} />
            </Big>
          </Card>
          <Card>
            <Big label={l.operators}>
              <Num value={plan?.workers?.length ?? null} />
            </Big>
            <ul className="mt-4 text-[19px] text-[var(--p-ink2)]">
              {(plan?.workers ?? []).map((w: any) => (
                <li key={w.name}>
                  {w.name}
                  {w.qualifications?.includes('REACH_TRUCK') ? ` · ${l.reach}` : ''}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <Big label={l.candidates}>
              <Num value={plan?.candidatePositions ?? null} />
            </Big>
          </Card>
        </div>
      );
    case 4: {
      const wt = plan?.walkTask;
      const safety = Object.entries(plan?.omitted ?? {}).reduce((s, [k, v]) => s + (['SAFETY_INELIGIBLE', 'NO_QUALIFIED_WORKER'].includes(k) ? (v as number) : 0), 0);
      return (
        <div>
          <div className="grid grid-cols-4 gap-5">
            <Card><Big label={l.solver}><span className="text-[44px] num" dir="ltr">{plan?.solver}</span></Big><p className="mt-2 text-[18px] text-[var(--p-jade-bright)] font-semibold num" dir="ltr">{plan?.status}</p></Card>
            <Card><Big label={l.tasks}><Num value={plan?.tasksChosen ?? null} /></Big></Card>
            <Card><Big label={l.minutes}><Num value={plan?.minutesUsed ?? null} /><span className="text-[28px] text-[var(--p-ink3)]">/<span className="num">{plan?.budgetMins}</span></span></Big></Card>
            <Card><Big label={l.covered}><Num value={plan?.coveredLines ?? null} /><span className="text-[28px] text-[var(--p-ink3)]">/<span className="num">{plan?.totalLines}</span></span></Big></Card>
          </div>
          {wt && <p className="mt-7 text-[26px] font-semibold">{fmt(l.walkTask, { loc: wt.location, who: wt.worker?.name, start: wt.startMin, mins: wt.minutes })}</p>}
          <p className="mt-3 text-[20px] text-[var(--p-ink2)] flex items-center gap-2"><ShieldCheck className="size-5 text-[var(--p-jade-bright)]" aria-hidden />{fmt(l.safety, { n: safety })}</p>
        </div>
      );
    }
    case 5: {
      const total = plan?.totalLines ?? 1;
      const bars = [
        { k: l.ours, v: plan?.coveredLines ?? 0, c: 'var(--p-jade-bright)' },
        { k: l.simple, v: plan?.baseline?.coveredLines ?? 0, c: 'var(--p-ink3)' },
      ];
      return (
        <Card>
          <p className="text-[20px] text-[var(--p-ink2)]">{l.vs} · <span className="num">{plan?.budgetMins}</span> min</p>
          <div className="mt-7 flex flex-col gap-7">
            {bars.map((b, i) => (
              <div key={b.k}>
                <div className="flex justify-between text-[24px] font-bold mb-3"><span>{b.k}</span><span className="num">{b.v} / {total}</span></div>
                <div className="h-[40px] rounded-[8px] bg-[var(--p-bg)] overflow-hidden">
                  <motion.div className="h-full rounded-[8px] origin-left rtl:origin-right" style={{ background: b.c, width: `${(b.v / total) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, ease: EASE, delay: i * 0.15 }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      );
    }
    case 6:
      return (
        <div className="flex gap-10 items-start">
          <div className="w-[330px] h-[560px] rounded-[42px] border-[10px] border-[#1d3e3a] bg-[#f8f9f6] text-[#192321] p-6 shrink-0 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
            <p className="text-[14px] text-[#66726e] flex items-center gap-1.5"><Smartphone className="size-4" aria-hidden />{count?.operator?.name}</p>
            <p className="mt-3 text-[30px] font-extrabold num" dir="ltr">{count?.location}</p>
            <p className="text-[16px] num" dir="ltr">SKU-70022</p>
            <ul className="mt-4 flex flex-col gap-2">
              {(count?.safetyChecks ?? []).map((c: string) => (
                <li key={c} className="flex items-center gap-2 text-[15px]"><span className="grid place-items-center size-5 rounded bg-[#2a6656] text-white"><Check className="size-3.5" aria-hidden /></span>{l.checks[c] ?? c}</li>
              ))}
            </ul>
            <p className="mt-5 text-[14px] text-[#66726e] flex items-center gap-1.5"><Lock className="size-3.5" aria-hidden />{l.noExpected}</p>
            <div className="mt-2 h-[64px] rounded-[10px] border-2 border-[#2a6656] grid place-items-center text-[36px] font-extrabold num">{count?.observed}</div>
          </div>
          <div className="pt-6">
            <p className="text-[30px] font-bold">{fmt(l.phoneTitle, { who: count?.operator?.name })}</p>
            <p className="mt-3 text-[24px] text-[var(--p-ink2)] max-w-[620px]">{l.noExpected}.</p>
            <p className="mt-10 text-[22px] text-[var(--p-ink2)]">{l.entered}</p>
            <p className="text-[120px] font-extrabold leading-none num"><Num value={count?.observed ?? null} /></p>
          </div>
        </div>
      );
    case 7:
      return (
        <div className="grid grid-cols-[0.9fr_1.4fr] gap-6">
          <Card>
            <div className="flex flex-col gap-5">
              <div className="flex justify-between text-[26px]"><span className="text-[var(--p-ink2)]">{l.recorded}</span><span className="num font-extrabold">{count?.recorded}</span></div>
              <div className="flex justify-between text-[26px]"><span className="text-[var(--p-ink2)]">{l.observed}</span><span className="num font-extrabold">{count?.observed}</span></div>
              <div className="flex justify-between text-[34px] border-t border-[var(--p-line)] pt-4"><span>{l.diff}</span><span className="num font-extrabold text-[var(--p-danger)]" dir="ltr">{count?.difference}</span></div>
            </div>
          </Card>
          <Card>
            <LineTable lines={count?.lines ?? []} l={l} />
          </Card>
        </div>
      );
    case 8:
      return (
        <div className="grid grid-cols-[1.25fr_1fr] gap-6">
          <Card>
            <p className="text-[19px] text-[var(--p-ink2)]">{l.checked}</p>
            <ul className="mt-4 flex flex-col">
              {(inv?.checks ?? []).map((c: any) => (
                <li key={c.code} className="flex items-center justify-between gap-4 h-[58px] border-b border-[var(--p-line)] text-[23px]">
                  <span className="font-semibold">{l.causes[c.code] ?? c.code}</span>
                  <span className={`inline-flex items-center gap-2 text-[19px] ${c.found ? 'text-[var(--p-amber)]' : 'text-[var(--p-ink3)]'}`}>{c.found ? <Check className="size-5" aria-hidden /> : <X className="size-5" aria-hidden />}{c.found ? l.matched : l.notMatched}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <p className="text-[19px] text-[var(--p-ink2)]">{l.verdict}</p>
            <p className="mt-2 text-[44px] font-extrabold text-[var(--p-sand)]">{l.causes[inv?.hypotheses?.[0]?.code] ?? '—'}</p>
            {inv?.hypotheses?.[0]?.code === 'UNEXPLAINED' && <p className="mt-3 text-[22px] text-[var(--p-ink2)] leading-snug">{l.unexplained}</p>}
            <p className="mt-6 text-[19px] text-[var(--p-ink2)]">{l.missing}</p>
            <ul className="mt-2 text-[22px] font-semibold">{(inv?.hypotheses?.[0]?.missingInfo ?? []).map((m: string) => <li key={m}>{l.miss[m] ?? m}</li>)}</ul>
            <p className="mt-6 text-[17px] text-[var(--p-ink3)] num" dir="ltr">{inv?.caseNo} · {inv?.state}</p>
          </Card>
        </div>
      );
    case 9: {
      const p = cor?.proposals?.[0];
      return (
        <div className="grid grid-cols-[1.3fr_1fr] gap-6">
          <Card>
            <p className="text-[26px] font-bold">{fmt(l.correction, { loc: count?.location })} <span className="num text-[var(--p-danger)]" dir="ltr">{p?.deltaQty}</span></p>
            <div className="mt-6 flex flex-col gap-4 text-[23px]">
              <p className="flex items-center gap-3"><UserCheck className="size-6 text-[var(--p-ink2)]" aria-hidden />{l.proposed}: <b>{p?.proposedBy?.name}</b></p>
              <p className="flex items-center gap-3"><ShieldCheck className="size-6 text-[var(--p-jade-bright)]" aria-hidden />{l.approved}: <b>{p?.approvedBy?.name}</b></p>
            </div>
            <p className="mt-6 text-[21px] text-[var(--p-ink2)]">{fmt(l.instruction, { n: cor?.sourceWrites })}</p>
          </Card>
          <Card>
            {(cor?.decisions ?? []).map((d: any) => (
              <p key={d.orderNo} className="text-[24px] font-semibold leading-snug">{fmt(l.decision, { order: d.orderNo, n: d.shortQty })}</p>
            ))}
          </Card>
        </div>
      );
    }
    case 10: {
      const o = cor?.outcome;
      return (
        <div className="grid grid-cols-[1fr_1.5fr] gap-6">
          <Card>
            <div className="flex gap-12">
              <Big label={l.protected} tone="var(--p-jade-bright)"><Num value={o?.ready ?? null} /></Big>
              <Big label={l.stillShort} tone="var(--p-amber)"><Num value={o?.shortUnits ?? null} /><span className="text-[26px] ms-2">{l.units}</span></Big>
            </div>
            <p className="mt-7 text-[22px] font-semibold">{l.noStock}</p>
            <p className="mt-2 text-[19px] text-[var(--p-ink2)]">{l.notYet}</p>
          </Card>
          <Card>
            <LineTable lines={cor?.lines ?? []} l={l} />
          </Card>
        </div>
      );
    }
  }
  return null;
}
