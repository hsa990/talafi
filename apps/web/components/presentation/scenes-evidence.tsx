'use client';
import { motion } from 'motion/react';
import { ClipboardList, Database, EyeOff, FileSpreadsheet, HardHat, Lock, PackageX, ScrollText, ShieldCheck, UserCheck, Clock } from 'lucide-react';
import type { PresentationData } from '@/lib/server/services/presentation-data';
import { ui } from '@/lib/presentation/content';
import { EASE, Headline, Num, Provenance, Reveal, useScene } from './kit';

const V = {
  en: {
    setup: '{seeds} simulation runs · {days} days each · {mins} counting minutes a day · same safety rules',
    shortLines: 'Short order lines per {days} days',
    lower: 'lower is better',
    policies: { RANDOM: 'Periodic rotation', ABC: 'ABC by movement', DETERMINISTIC: 'Order-aware rules', ML_ENHANCED: 'AI-enhanced' } as Record<string, string>,
    sig: 'significant',
    notSig: 'not significant',
    vs: 'vs',
    metric: 'Per {days} days, mean of {seeds} runs',
    prePick: 'Gaps found before pick',
    recovered: 'Order lines recovered',
    minutes: 'Counting minutes',
    sla: 'Dispatch on time',
    accuracy: 'Record accuracy at the end',
    resolution: 'Resolution time',
    notModelled: 'not modelled',
    honest: 'ABC ends with more accurate records: we spend the same minutes on orders, not on the book.',
    kpiTitle: 'FLOW’s four KPIs',
    target: 'FLOW target (brief)',
    synthetic: 'Synthetic result',
    measured: 'Measured at FLOW',
    awaiting: 'awaiting pilot',
    kpi: ['Inventory accuracy', 'Oversold lines per month', 'Inventory adjustment value', 'Discrepancy resolution time'],
    targets: ['96.8% → ≥ 99.5%', '149 → < 40 a month', 'index 118 → < 50', '6.5 → ≤ 2 days'],
    syn: ['{acc}% vs {abc}% ABC', '{rules} vs {random} short lines', 'SAR {adj} vs {adjr} gross', 'not modelled'],
    labelSyn: 'Synthetic, simulated warehouse',
    labelTarget: 'FLOW’s targets from the brief; baselines illustrative. Not results',
    noLab: 'Saved simulation run not found.',
  },
  ar: {
    setup: '{seeds} تشغيلًا للمحاكاة · {days} يومًا لكل تشغيل · {mins} دقيقة عدّ يوميًا · قواعد السلامة نفسها',
    shortLines: 'بنود الطلبات الناقصة لكل {days} يومًا',
    lower: 'الأقل أفضل',
    policies: { RANDOM: 'العدّ الدوري', ABC: 'تصنيف ABC حسب الحركة', DETERMINISTIC: 'قواعد مرتبطة بالطلبات', ML_ENHANCED: 'معزز بالذكاء الاصطناعي' } as Record<string, string>,
    sig: 'ذو دلالة',
    notSig: 'بلا دلالة إحصائية',
    vs: 'مقابل',
    metric: 'لكل {days} يومًا، متوسط {seeds} تشغيلًا',
    prePick: 'فروقات اكتُشفت قبل الالتقاط',
    recovered: 'بنود طلبات أُنقذت',
    minutes: 'دقائق العدّ',
    sla: 'الشحن في الموعد',
    accuracy: 'دقة السجلات في النهاية',
    resolution: 'زمن المعالجة',
    notModelled: 'غير مُنمذج',
    honest: 'تصنيف ABC ينتهي بسجلات أدق: نحن نصرف الدقائق نفسها على الطلبات لا على الدفاتر.',
    kpiTitle: 'مؤشرات فلو الأربعة',
    target: 'هدف فلو (الوثيقة)',
    synthetic: 'نتيجة اصطناعية',
    measured: 'مقاس لدى فلو',
    awaiting: 'بانتظار التجربة',
    kpi: ['دقة المخزون', 'البنود المباعة بلا مخزون شهريًا', 'قيمة تسويات المخزون', 'زمن معالجة الفروقات'],
    targets: ['من 96.8% إلى 99.5% فأكثر', 'من 149 إلى أقل من 40 شهريًا', 'المؤشر من 118 إلى أقل من 50', 'من 6.5 أيام إلى يومين أو أقل'],
    syn: ['{acc}% مقابل {abc}% لـABC', '{rules} مقابل {random} بندًا ناقصًا', '{adj} مقابل {adjr} ريال إجمالي', 'غير مُنمذج'],
    labelSyn: 'اصطناعية، مستودع محاكى',
    labelTarget: 'أهداف فلو من الوثيقة، وخطوط الأساس توضيحية. ليست نتائج',
    noLab: 'لم يُعثر على تشغيل المحاكاة المحفوظ.',
  },
};
const fmt = (s: string, p: Record<string, string | number | null | undefined>) => s.replace(/\{(\w+)\}/g, (_, k: string) => (p[k] === undefined || p[k] === null ? '—' : String(p[k])));
const ORDER = ['RANDOM', 'ABC', 'DETERMINISTIC', 'ML_ENHANCED'] as const;
const COLOR: Record<string, string> = { RANDOM: 'var(--p-ink3)', ABC: 'var(--p-erp)', DETERMINISTIC: 'var(--p-wms)', ML_ENHANCED: 'var(--p-jade-bright)' };

export function ValidationScene({ step, data }: { step: number; data: PresentationData }) {
  const { locale, instant } = useScene();
  const v = V[locale];
  const t = ui(locale);
  const lab = data.lab;
  if (!lab) return <p className="absolute inset-0 grid place-items-center text-[30px]">{v.noLab}</p>;
  const P = lab.policies;
  const max = Math.max(...ORDER.map((k) => P[k].shortLines ?? 0)) * 1.12;
  const pair = (a: string, b: string) => lab.paired.find((p) => p.a === a && p.b === b);
  const comps = [pair('DETERMINISTIC', 'ABC'), pair('ML_ENHANCED', 'DETERMINISTIC')].filter(Boolean) as NonNullable<ReturnType<typeof pair>>[];
  const pct = (x: number | null) => (x === null ? null : Math.round(x * 1000) / 10);
  const sar = (h: number | null) => (h === null ? '—' : Math.round(h / 100).toLocaleString('en-GB'));
  const syn = [
    fmt(v.syn[0]!, { acc: pct(P.DETERMINISTIC.endAccuracy), abc: pct(P.ABC.endAccuracy) }),
    fmt(v.syn[1]!, { rules: P.DETERMINISTIC.shortLines?.toFixed(2), random: P.RANDOM.shortLines?.toFixed(2) }),
    fmt(v.syn[2]!, { adj: sar(P.DETERMINISTIC.adjustmentHalalas), adjr: sar(P.RANDOM.adjustmentHalalas) }),
    v.syn[3]!,
  ];
  return (
    <div className="absolute inset-0 px-[96px] pt-[72px]">
      <div className="flex items-start justify-between gap-8">
        <Headline text={t('validationTitle')} className="pres-h2 max-w-[1000px]" />
        <Provenance kind="synthetic">{v.labelSyn}</Provenance>
      </div>
      <Reveal show={step >= 0} delay={0.3}>
        <p className="mt-3 text-[21px] text-[var(--p-ink2)]">{fmt(v.setup, { seeds: lab.seeds, days: lab.horizonDays, mins: lab.budgetMinsPerDay })}</p>
      </Reveal>
      {/* Chart and table share the stage; the KPI board takes over on step 3. */}
      <motion.div className="absolute start-[96px] end-[96px] top-[250px] bottom-[60px]" initial={false} animate={{ opacity: step >= 3 ? 0 : 1, y: step >= 3 ? -20 : 0 }} transition={instant ? { duration: 0 } : { duration: 0.4, ease: EASE }} aria-hidden={step >= 3}>
        <div className="grid grid-cols-[1.05fr_1fr] gap-12 h-full">
          <div>
            <p className="text-[22px] font-bold">{fmt(v.shortLines, { days: lab.horizonDays })} <span className="text-[var(--p-ink3)] font-semibold text-[18px]">· {v.lower}</span></p>
            <div className="mt-6 flex flex-col gap-5">
              {ORDER.map((k, i) => {
                const val = P[k].shortLines ?? 0;
                return (
                  <div key={k} className="grid grid-cols-[250px_1fr_82px] items-center gap-4">
                    <span className="text-[21px] font-semibold">{v.policies[k]}</span>
                    <div className="h-[46px] rounded-[8px] bg-[var(--p-surface)] overflow-hidden">
                      <motion.div className="h-full rounded-[8px] origin-left rtl:origin-right" style={{ width: `${(val / max) * 100}%`, background: COLOR[k] }} initial={false} animate={{ scaleX: step >= 1 ? 1 : 0 }} transition={instant ? { duration: 0 } : { duration: 0.6, ease: EASE, delay: step >= 1 ? i * 0.14 : 0 }} />
                    </div>
                    <span className="text-[30px] font-extrabold text-end"><Num value={step >= 1 ? val : 0} decimals={2} /></span>
                  </div>
                );
              })}
            </div>
            <div className="mt-8 flex flex-col gap-3">
              {comps.map((c, i) => (
                <Reveal key={c.a + c.b} show={step >= 1} delay={0.7 + i * 0.15} className="text-[19px] text-[var(--p-ink2)]">
                  <span className="font-semibold text-[var(--p-ink)]">{v.policies[c.a]}</span> {v.vs} {v.policies[c.b]}:{' '}
                  <span className="num font-bold text-[var(--p-ink)]" dir="ltr">{c.diff > 0 ? '+' : '−'}{Math.abs(c.diff).toFixed(2)} [{c.ci[0].toFixed(2)}, {c.ci[1].toFixed(2)}]</span>{' '}
                  <span className={c.significant ? 'text-[var(--p-jade-bright)]' : 'text-[var(--p-amber)]'}>{c.significant ? v.sig : v.notSig}</span>
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal show={step >= 2} className="rounded-[16px] bg-[var(--p-surface)] p-7">
            <p className="text-[18px] text-[var(--p-ink3)]">{fmt(v.metric, { days: lab.horizonDays, seeds: lab.seeds })}</p>
            <table className="mt-3 w-full text-[19px]">
              <thead>
                <tr className="text-[15px] text-[var(--p-ink3)]">
                  <th className="text-start font-semibold pb-2" />
                  {ORDER.map((k) => (
                    <th key={k} className="text-end font-semibold pb-2 px-1 leading-tight w-[96px]" style={{ color: COLOR[k] }}>{v.policies[k]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  [v.prePick, (k: string) => P[k as keyof typeof P].prePick?.toFixed(1), 'max'],
                  [v.recovered, (k: string) => P[k as keyof typeof P].recovered?.toFixed(2), 'max'],
                  [v.minutes, (k: string) => P[k as keyof typeof P].countMinutes?.toFixed(0), null],
                  [v.sla, (k: string) => pct(P[k as keyof typeof P].sla)?.toFixed(1) + '%', null],
                  [v.accuracy, (k: string) => pct(P[k as keyof typeof P].endAccuracy)?.toFixed(1) + '%', 'max'],
                ].map(([label, f, best]) => {
                  const vals = ORDER.map((k) => Number(String((f as (k: string) => string)(k)).replace('%', '')));
                  const top = best === 'max' ? Math.max(...vals) : null;
                  return (
                    <tr key={label as string} className="border-t border-[var(--p-line)] h-[52px]">
                      <td className="pe-2 leading-tight">{label as string}</td>
                      {ORDER.map((k, i) => (
                        <td key={k} className={`num text-end px-1 ${top !== null && vals[i] === top ? 'font-extrabold text-[var(--p-ink)]' : 'text-[var(--p-ink2)]'}`}>{(f as (k: string) => string)(k)}</td>
                      ))}
                    </tr>
                  );
                })}
                <tr className="border-t border-[var(--p-line)] h-[52px]">
                  <td>{v.resolution}</td>
                  <td colSpan={4} className="text-end text-[var(--p-ink3)]">{v.notModelled}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-5 text-[19px] text-[var(--p-amber)] leading-snug">{v.honest}</p>
          </Reveal>
        </div>
      </motion.div>
      {/* FLOW KPI board: targets, synthetic results and measured results never share a column. */}
      <motion.div className="absolute start-[96px] end-[96px] top-[260px]" initial={false} animate={{ opacity: step >= 3 ? 1 : 0, y: step >= 3 ? 0 : 20 }} transition={instant ? { duration: 0 } : { duration: 0.45, ease: EASE, delay: step >= 3 ? 0.15 : 0 }} aria-hidden={step < 3}>
        <div className="flex items-center gap-4">
          <p className="text-[30px] font-extrabold">{v.kpiTitle}</p>
          <Provenance kind="target">{v.labelTarget}</Provenance>
        </div>
        <table className="mt-6 w-full text-[24px]">
          <thead>
            <tr className="text-[18px]">
              <th className="text-start font-semibold pb-3 text-[var(--p-ink3)]" />
              <th className="text-start font-semibold pb-3 text-[var(--p-erp)]">{v.target}</th>
              <th className="text-start font-semibold pb-3 text-[var(--p-jade-bright)]">{v.synthetic}</th>
              <th className="text-start font-semibold pb-3 text-[var(--p-ink2)]">{v.measured}</th>
            </tr>
          </thead>
          <tbody>
            {v.kpi.map((k, i) => (
              <tr key={k} className="border-t border-[var(--p-line)] h-[84px]">
                <td className="font-bold pe-6">{k}</td>
                <td className="num">{v.targets[i]}</td>
                <td className="num text-[var(--p-ink2)]">{syn[i]}</td>
                <td className="text-[var(--p-ink3)]">{v.awaiting}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}

/* ───────────────────────────── Scene 06 · Implementation and safety ───────────────────────────── */

const R = {
  en: {
    stages: [
      ['Authorised exports', 'CSV templates, data checks, no access to live systems'],
      ['Shadow reconciliation', 'Daily report, nothing changes in ERP or WMS'],
      ['One-zone pilot', 'Blind counts on the plan, book quantity recorded'],
      ['Evaluate and calibrate', 'FLOW’s KPIs against the pre-pilot baseline'],
      ['API integration', 'Only if the pilot earns it, still read-only'],
    ],
    safety: [
      ['No WMS or ERP replacement', 'Reads exports, writes instructions'],
      ['Supervisor approval', 'The proposer can never approve'],
      ['Safe counting windows', 'Live aisles only inside approved windows'],
      ['Authorised people and equipment', 'Reach-truck counts need the qualification'],
      ['Blind counting', 'Operators never see the expected quantity'],
      ['Damage quarantine', 'Never released to sellable automatically'],
      ['Full audit trail', 'Who, what, before, after, why'],
      ['Saudi data protection', 'PDPL review before any real staff data'],
    ],
    report: 'Monday 07:00 · reconciliation report',
    compared: 'SKUs compared',
    matched: 'ERP and WMS agree',
    action: 'Need action',
    shelf: 'Shelf disagrees',
    causes: 'Open cases by likely cause',
    c: { POSTING_OVERDUE: 'Overdue posting', DUPLICATE_POSTING: 'Duplicate posting', UNEXPLAINED: 'Not yet explained', PICK_QUANTITY_ERROR: 'Pick quantity error', UNRECORDED_DAMAGE: 'Unrecorded damage', WRONG_LOCATION: 'Wrong location', RECEIVING_DISCREPANCY: 'Receiving discrepancy', RETURNS_NOT_BOOKED: 'Return not booked', POSTING_DELAY: 'Posting delay' } as Record<string, string>,
    demo: 'Synthetic demo tenant, real report service',
  },
  ar: {
    stages: [
      ['ملفات مصدّرة معتمدة', 'قوالب CSV وفحص البيانات، دون وصول للأنظمة الحية'],
      ['مطابقة في وضع المراقبة', 'تقرير يومي، ولا يتغير شيء في ERP أو WMS'],
      ['تجربة في منطقة واحدة', 'عدّ أعمى حسب الخطة مع تسجيل الكمية الدفترية'],
      ['التقييم والمعايرة', 'مؤشرات فلو مقارنة بخط الأساس قبل التجربة'],
      ['الربط عبر واجهات برمجية', 'فقط إذا أثبتت التجربة جدواها، وللقراءة فقط'],
    ],
    safety: [
      ['لا يستبدل WMS ولا ERP', 'يقرأ الملفات ويكتب تعليمات فقط'],
      ['اعتماد المشرف', 'من يقترح لا يعتمد أبدًا'],
      ['نوافذ عدّ آمنة', 'الممرات النشطة داخل النوافذ المعتمدة فقط'],
      ['موظفون ومعدات مصرّح بها', 'عدّ الرافعة يتطلب التأهيل'],
      ['العدّ الأعمى', 'لا يرى المشغل الكمية المتوقعة'],
      ['عزل التالف', 'لا يعود للبيع تلقائيًا أبدًا'],
      ['سجل تدقيق كامل', 'من وماذا وقبل وبعد ولماذا'],
      ['حماية البيانات في المملكة', 'مراجعة نظام حماية البيانات الشخصية قبل أي بيانات موظفين حقيقية'],
    ],
    report: 'الاثنين 07:00 · تقرير المطابقة',
    compared: 'صنفًا تمت مطابقته',
    matched: 'ERP وWMS متطابقان',
    action: 'تحتاج إجراء',
    shelf: 'الرف مختلف',
    causes: 'الحالات المفتوحة حسب السبب المرجح',
    c: { POSTING_OVERDUE: 'ترحيل متأخر جدًا', DUPLICATE_POSTING: 'ترحيل مكرر', UNEXPLAINED: 'لم يُفسَّر بعد', PICK_QUANTITY_ERROR: 'خطأ في كمية الالتقاط', UNRECORDED_DAMAGE: 'تالف غير مسجّل', WRONG_LOCATION: 'موقع خاطئ', RECEIVING_DISCREPANCY: 'فرق في الاستلام', RETURNS_NOT_BOOKED: 'مرتجع لم يُسجَّل', POSTING_DELAY: 'تأخر الترحيل' } as Record<string, string>,
    demo: 'منشأة تجريبية اصطناعية، وخدمة التقرير الفعلية',
  },
};
const SAFETY_ICONS = [Database, UserCheck, Clock, HardHat, EyeOff, PackageX, ScrollText, Lock];

export function RolloutScene({ step, data }: { step: number; data: PresentationData }) {
  const { locale, instant } = useScene();
  const r = R[locale];
  const t = ui(locale);
  const d = data.demo;
  const action = d ? d.compared - (d.byClass.MATCHED ?? 0) : null;
  return (
    <div className="absolute inset-0 px-[96px] pt-[72px]">
      <Headline text={t('rolloutTitle')} className="pres-h2" />
      {/* roadmap */}
      <div className="relative mt-12">
        <motion.div className="absolute start-[22px] end-[22px] top-[22px] h-[3px] bg-[var(--p-jade)] origin-left rtl:origin-right" initial={false} animate={{ scaleX: 1 }} transition={instant ? { duration: 0 } : { duration: 0.65, ease: EASE }} />
        <ol className="relative grid grid-cols-5 gap-6">
          {r.stages.map(([h, s], i) => (
            <Reveal as="li" key={h} show delay={0.15 + i * 0.16} className="">
              <span className={`grid place-items-center size-[46px] rounded-full text-[20px] font-extrabold num ${i < 2 ? 'bg-[var(--p-jade)] text-[#0B201D]' : 'bg-[var(--p-bg)] border-2 border-[var(--p-jade)]'}`}>{i + 1}</span>
              <p className="mt-4 text-[23px] font-bold leading-tight">{h}</p>
              <p className="mt-1 text-[17px] text-[var(--p-ink2)] leading-snug">{s}</p>
            </Reveal>
          ))}
        </ol>
      </div>
      <div className="absolute start-[96px] end-[96px] top-[440px] bottom-[60px] grid grid-cols-[1.25fr_1fr] gap-10">
        <ul className="grid grid-cols-2 gap-x-8 gap-y-5 content-start">
          {r.safety.map(([h, s], i) => {
            const Icon = SAFETY_ICONS[i]!;
            return (
              <Reveal as="li" key={h} show={step >= 1} delay={i * 0.06} className="flex gap-4">
                <Icon className="size-7 shrink-0 text-[var(--p-jade-bright)] mt-1" aria-hidden />
                <div>
                  <p className="text-[21px] font-bold leading-tight">{h}</p>
                  <p className="text-[16px] text-[var(--p-ink2)] leading-snug">{s}</p>
                </div>
              </Reveal>
            );
          })}
        </ul>
        <Reveal show={step >= 2} className="rounded-[16px] bg-[var(--p-ivory)] text-[#192321] p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[21px] font-extrabold flex items-center gap-2"><FileSpreadsheet className="size-6 text-[#2a6656]" aria-hidden />{r.report}</p>
          </div>
          {d ? (
            <>
              <div className="mt-5 grid grid-cols-4 gap-3">
                {[
                  [d.compared, r.compared, '#192321'],
                  [d.byClass.MATCHED ?? 0, r.matched, '#1d6a4c'],
                  [action, r.action, '#a8251c'],
                  [d.shelfMismatch, r.shelf, '#8a5300'],
                ].map(([n, label, c]) => (
                  <div key={label as string}>
                    <p className="text-[38px] font-extrabold num leading-none" style={{ color: c as string }}>{n as number}</p>
                    <p className="mt-1 text-[15px] text-[#4b5854] leading-tight">{label as string}</p>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-[16px] font-bold text-[#4b5854]">{r.causes}</p>
              <ul className="mt-2 flex flex-col gap-2">
                {d.byCause.slice(0, 4).map((c) => (
                  <li key={c.code} className="flex items-center gap-3 text-[17px]">
                    <span className="w-[190px] shrink-0">{r.c[c.code] ?? c.code}</span>
                    <span className="h-[14px] rounded-full bg-[#569f8c]" style={{ width: `${(c.n / Math.max(...d.byCause.map((x) => x.n))) * 160}px` }} />
                    <span className="num font-bold">{c.n}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[14px] text-[#66726e] flex items-center gap-1.5"><ShieldCheck className="size-4" aria-hidden />{r.demo}</p>
            </>
          ) : (
            <p className="mt-4 text-[18px] flex items-center gap-2"><ClipboardList className="size-5" aria-hidden />—</p>
          )}
        </Reveal>
      </div>
    </div>
  );
}
