'use client';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, ArrowLeft, Clock3, Copy, PackageX, Hand, Timer, Eye, Ban } from 'lucide-react';
import { ui } from '@/lib/presentation/content';
import { DrawnMark, EASE, Headline, Num, Provenance, Reveal, useScene } from './kit';


/* ───────────────────────────── Scene 01 · The hook ───────────────────────────── */

const RECORDS = [
  { key: 'erp', qty: 120, color: 'var(--p-erp)' },
  { key: 'wms', qty: 64, color: 'var(--p-wms)' },
  { key: 'shelf', qty: 18, color: 'var(--p-shelf)' },
] as const;
// FLOW's case A-1187 (Challenge 3 brief): drawn to scale, one bar per record.
const SHELF = 18;
const ORDER = 40;
const STAGE_H = 435; // stage px for the tallest record
const PX = STAGE_H / 120;

export function HookScene({ step }: { step: number }) {
  const { locale, instant } = useScene();
  const t = ui(locale);
  const lineY = SHELF * PX; // what the shelf can actually ship
  return (
    <div className="absolute inset-0 px-[110px] pt-[86px]">
      <Headline text={t('hookTitle')} className="pres-h1 max-w-[1180px]" />
      <div className="absolute start-[110px] end-[110px] bottom-[96px] flex items-end gap-[64px]">
        <div className="relative flex items-end gap-[56px]" style={{ height: STAGE_H }}>
          <motion.div
            className="absolute start-[-24px] end-[-24px] border-t-2 border-dashed border-[var(--p-shelf)]"
            style={{ bottom: lineY }}
            initial={false}
            animate={{ opacity: step >= 2 ? 1 : 0, scaleX: step >= 2 ? 1 : 0.4 }}
            transition={instant ? { duration: 0 } : { duration: 0.5, ease: EASE }}
          />
          {RECORDS.map((r, ri) => {
            const over = Math.max(0, r.qty - SHELF) * PX;
            return (
              <div key={r.key} className="flex flex-col items-center gap-4">
                <motion.div
                  className="relative w-[150px] flex flex-col justify-end origin-bottom"
                  style={{ height: STAGE_H }}
                  initial={false}
                  animate={{ opacity: step >= 1 ? 1 : 0, scaleY: step >= 1 ? 1 : 0.92 }}
                  transition={instant ? { duration: 0 } : { duration: 0.4, ease: EASE, delay: step >= 1 && step < 2 ? ri * 0.2 : 0 }}
                >
                  {over > 0 && (
                    <div
                      className="w-full rounded-t-[5px]"
                      style={{ height: over, background: step >= 2 ? 'transparent' : r.color, border: step >= 2 ? `2px dashed ${ri === 0 ? 'var(--p-danger)' : 'var(--p-amber)'}` : '2px solid transparent', transition: instant ? 'none' : 'background-color 240ms ease-out, border-color 240ms ease-out' }}
                    />
                  )}
                  <div className={over > 0 ? 'w-full' : 'w-full rounded-t-[5px]'} style={{ height: lineY, background: r.color }} />
                </motion.div>
                <Reveal show={step >= 1} delay={0.2 + ri * 0.2} className="text-center">
                  <p className="text-[24px] font-bold" style={{ color: r.color }}>
                    {t(r.key)} <Num value={step >= 1 ? r.qty : 0} className="ms-1 text-[var(--p-ink)]" />
                  </p>
                  <p className="text-[17px] text-[var(--p-ink3)]">{t(`${r.key}Sub`)}</p>
                </Reveal>
              </div>
            );
          })}
        </div>
        <div className="flex-1 pb-[68px]">
          <Reveal show={step >= 2} delay={0.25}>
            <p className="flex items-baseline gap-5">
              <span className="text-[200px] leading-[0.8] font-extrabold text-[var(--p-danger)]">
                <Num value={step >= 2 ? ORDER - SHELF : 0} />
              </span>
              <span className="text-[38px] font-bold leading-tight max-w-[360px]">{t('unitsAtRisk')}</span>
            </p>
            <p className="mt-5 text-[22px] text-[var(--p-ink2)] max-w-[560px]">{t('atRiskNote')}</p>
          </Reveal>
          <Reveal show={step >= 1} delay={0.6} className="mt-8">
            <Provenance kind="illustrative">{t('illustrative')}</Provenance>
          </Reveal>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── Scene 02 · Drift ───────────────────────────── */

const STATIONS = ['receiving', 'putaway', 'storage', 'damage', 'picking', 'dispatch'] as const;
const ERRORS = [
  { at: 0.5, key: 'errPosting', icon: Clock3, line: 0 },
  { at: 1.5, key: 'errDuplicate', icon: Copy, line: 0 },
  { at: 3, key: 'errDamage', icon: PackageX, line: 2 },
  { at: 4, key: 'errPick', icon: Hand, line: 1 },
];
// Three record lines across the flow. Aligned at first; after each slip one of them steps away.
const X0 = 140, X1 = 1460, SPAN = (X1 - X0) / 5;
const xs = [0, 1, 2, 3, 4, 5].map((i) => X0 + i * SPAN);
function linePath(offsets: number[]) {
  // smooth step path through six stations: offsets[i] = vertical offset after station i
  let d = `M ${X0 - 60} ${offsets[0]}`;
  for (let i = 0; i < 6; i++) {
    const y = offsets[i]!;
    const prev = i === 0 ? offsets[0]! : offsets[i - 1]!;
    const xm = xs[i]! - SPAN / 2;
    d += i === 0 ? ` L ${xs[0]} ${y}` : ` C ${xm} ${prev} ${xm} ${y} ${xs[i]} ${y}`;
  }
  return d + ` L ${X1 + 60} ${offsets[5]}`;
}
const BASE = 470;
const ALIGNED = [0, 0, 0, 0, 0, 0];
const ERP_D = [0, -18, -34, -34, -34, -34];
const WMS_D = [0, 0, 0, 0, 22, 22];
const SHELF_D = [0, 0, 0, 40, 40, 62];
const off = (d: number[], sep: number) => d.map((v) => BASE + sep + v);

export function DriftScene({ step }: { step: number }) {
  const { locale, instant, rtl } = useScene();
  const t = ui(locale);
  const div = step >= 1;
  const tr = instant ? { duration: 0 } : { duration: 0.6, ease: EASE };
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  return (
    <div className="absolute inset-0">
      <div className="px-[110px] pt-[86px]">
        <Headline text={t('driftTitle')} className="pres-h1" />
      </div>
      <svg className="absolute inset-0" width="1600" height="900" viewBox="0 0 1600 900" aria-hidden style={{ transform: rtl ? 'scaleX(-1)' : undefined }}>
        {[
          { d: div ? ERP_D : ALIGNED, sep: -16, c: 'var(--p-erp)' },
          { d: div ? WMS_D : ALIGNED, sep: 0, c: 'var(--p-wms)' },
          { d: div ? SHELF_D : ALIGNED, sep: 16, c: 'var(--p-shelf)' },
        ].map((l, i) => (
          <motion.path key={i} d={linePath(off(l.d, l.sep))} initial={false} animate={{ d: linePath(off(l.d, l.sep)) }} transition={{ ...tr, delay: div && !instant ? i * 0.15 : 0 }} stroke={l.c} strokeWidth="5" fill="none" strokeLinecap="round" />
        ))}
        {xs.map((x, i) => (
          <g key={i}>
            <line x1={x} x2={x} y1={BASE - 70} y2={BASE + 110} stroke="var(--p-line)" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
      {/* station labels (HTML, so text never mirrors) */}
      {STATIONS.map((s, i) => (
        <div key={s} className="absolute text-center w-[200px] -translate-x-1/2 rtl:translate-x-1/2" style={{ insetInlineStart: xs[i], top: BASE + 128 }}>
          <p className={`text-[21px] font-bold ${i === 4 && step >= 2 ? 'text-[var(--p-danger)]' : ''}`}>{t(s)}</p>
        </div>
      ))}
      {ERRORS.map((e, i) => {
        const Icon = e.icon;
        return (
          <Reveal
            key={e.key}
            show={step >= 1}
            delay={0.25 + i * 0.18}
            className="absolute flex items-center gap-2 whitespace-nowrap rounded-full bg-[var(--p-surface)] border border-[var(--p-line)] h-11 px-4 text-[19px] font-semibold"
            style={{ insetInlineStart: X0 + e.at * SPAN - 110, top: BASE - 120 - (i % 2) * 54 }}
          >
            <Icon className="size-5 text-[var(--p-amber)]" aria-hidden />
            {t(e.key)}
          </Reveal>
        );
      })}
      <div className="absolute start-[110px] end-[110px] bottom-[64px] flex items-end justify-between gap-10">
        <Reveal show={step >= 2} className="flex items-center gap-5">
          <span className="grid place-items-center size-[76px] rounded-full bg-[var(--p-danger)]/15 text-[var(--p-danger)]">
            <AlertTriangle className="size-9" aria-hidden />
          </span>
          <div>
            <p className="text-[30px] font-bold">{t('discoveredLate')}</p>
            <p className="text-[22px] text-[var(--p-ink2)] flex items-center gap-2">
              <Arrow className="size-5" aria-hidden /> {t('customer')}
            </p>
          </div>
        </Reveal>
        <Reveal show={step >= 2} delay={0.2} className="flex items-center gap-4 rounded-[14px] border border-[var(--p-line)] px-6 h-[92px]">
          <Timer className="size-9 text-[var(--p-sand)]" aria-hidden />
          <div>
            <p className="text-[44px] font-extrabold leading-none num" dir="ltr">48 h</p>
            <p className="text-[18px] text-[var(--p-ink2)]">{t('sla')}</p>
          </div>
        </Reveal>
        <Reveal show={step >= 3} delay={0.1} className="rounded-[14px] bg-[var(--p-sand)] text-[#0B201D] px-7 py-4 max-w-[460px]">
          <p className="text-[34px] font-extrabold leading-tight flex items-center gap-3" dir="ltr">
            <span className="text-[var(--p-erp-ink)]">ERP</span> = <span className="text-[#1d5848]">WMS</span>
            <Eye className="size-7 opacity-60" aria-hidden />
          </p>
          <p className="text-[24px] font-semibold">{t('agreeNot')}</p>
        </Reveal>
      </div>
    </div>
  );
}

/* ───────────────────────────── Scene 03 · Introducing TALAFI ───────────────────────────── */

const PIPE = ['sources', 'reconcile', 'predict', 'exposure', 'optimise', 'approve'] as const;

export function TalafiScene({ step }: { step: number }) {
  const { locale, instant, rtl } = useScene();
  const t = ui(locale);
  const tr = instant ? { duration: 0 } : { duration: 0.65, ease: EASE };
  return (
    <div className="absolute inset-0">
      {/* brand: centre stage on reveal, moves to the header once the architecture appears */}
      <motion.div
        className="absolute flex items-center gap-8"
        initial={false}
        animate={step === 0 ? { top: 250, insetInlineStart: 250, scale: 1 } : { top: 60, insetInlineStart: 96, scale: 0.42 }}
        style={{ transformOrigin: rtl ? 'top right' : 'top left' }}
        transition={tr}
      >
        <DrawnMark size={260} />
        <div>
          <p className="text-[120px] font-extrabold tracking-[0.06em] leading-none">TALAFI</p>
          <p className="text-[96px] font-bold leading-[1.15] font-arabic" lang="ar">
            تلافي
          </p>
        </div>
      </motion.div>
      <Reveal show={step === 0} delay={1.1} className="absolute start-[250px] top-[600px]">
        <p className="text-[52px] font-bold text-[var(--p-jade-bright)]">{t('slogan')}</p>
      </Reveal>
      <Reveal show={step >= 1} className="absolute start-[450px] top-[84px]">
        <p className="text-[34px] font-bold">{t('slogan')}</p>
        <p className="text-[22px] text-[var(--p-ink2)]">{t('talafiLayer')}</p>
      </Reveal>
      {/* architecture */}
      <div className="absolute start-[96px] end-[96px] top-[290px]">
        <div className="relative flex justify-between">
          <motion.div
            className="absolute start-[60px] end-[60px] top-[44px] h-[3px] bg-[var(--p-jade)] origin-left rtl:origin-right"
            initial={false}
            animate={{ scaleX: step >= 1 ? 1 : 0 }}
            transition={instant ? { duration: 0 } : { duration: 0.65, ease: EASE }}
          />
          {PIPE.map((p, i) => (
            <Reveal key={p} show={step >= 1} delay={i * 0.1} className="relative w-[200px] flex flex-col items-center text-center">
              <span className={`grid place-items-center size-[90px] rounded-full border-2 text-[30px] font-extrabold ${i === 5 ? 'bg-[var(--p-sand)] text-[#0B201D] border-[var(--p-sand)]' : 'bg-[var(--p-bg)] border-[var(--p-jade)] text-[var(--p-ink)]'}`}>
                <span className="num">{i + 1}</span>
              </span>
              <p className="mt-4 text-[22px] font-bold leading-tight">{t(p)}</p>
            </Reveal>
          ))}
        </div>
      </div>
      <div className="absolute start-[96px] end-[96px] bottom-[86px] grid grid-cols-3 gap-6">
        {[
          ['layerPredict', 'layerPredictSub', 'var(--p-erp)'],
          ['layerPrioritise', 'layerPrioritiseSub', 'var(--p-wms)'],
          ['layerPrevent', 'layerPreventSub', 'var(--p-shelf)'],
        ].map(([h, s, c], i) => (
          <Reveal key={h} show={step >= 2} delay={i * 0.14} className="rounded-[16px] bg-[var(--p-surface)] p-7 min-h-[188px]">
            <span className="block h-[5px] w-[56px] rounded-full mb-5" style={{ background: c }} />
            <p className="text-[38px] font-extrabold">{t(h!)}</p>
            <p className="mt-2 text-[22px] text-[var(--p-ink2)] leading-snug">{t(s!)}</p>
          </Reveal>
        ))}
      </div>
      <Reveal show={step >= 2} delay={0.5} className="absolute end-[96px] top-[100px]">
        <span className="inline-flex items-center gap-3 rounded-full border border-[var(--p-sand)]/50 h-12 px-5 text-[20px] font-semibold text-[var(--p-sand)]">
          <Ban className="size-5" aria-hidden /> {t('noWrites')}
        </span>
      </Reveal>
    </div>
  );
}

/* ───────────────────────────── Scene 07 · Close ───────────────────────────── */

export function CloseScene({ step, onJudges }: { step: number; onJudges: () => void }) {
  const { locale, instant } = useScene();
  const t = ui(locale);
  const tr = instant ? { duration: 0 } : { duration: 0.65, ease: EASE };
  // Three records converge on one decision node. No fourth line comes out of it.
  return (
    <div className="absolute inset-0">
      <svg className="absolute inset-0" width="1600" height="900" viewBox="0 0 1600 900" aria-hidden style={{ transform: locale === 'ar' ? 'scaleX(-1)' : undefined }}>
        {[
          { y: 250, c: 'var(--p-erp)' },
          { y: 330, c: 'var(--p-wms)' },
          { y: 410, c: 'var(--p-shelf)' },
        ].map((l, i) => (
          <motion.path
            key={i}
            d={`M 60 ${l.y} L 620 ${l.y} C 760 ${l.y} 800 330 940 330`}
            stroke={l.c}
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: 1, opacity: step >= 2 ? 0.35 : 1 }}
            transition={{ ...tr, delay: instant ? 0 : i * 0.12 }}
          />
        ))}
        <motion.rect x="946" y="300" width="60" height="60" fill="var(--p-ink)" initial={false} animate={{ rotate: 45, scale: 1 }} style={{ transformOrigin: '976px 330px' }} transition={tr} />
      </svg>
      <div className="absolute start-[110px] end-[110px] top-[520px]">
        <Headline text={t('closeTitle')} show={step >= 1} className="pres-h1 max-w-[1300px]" />
        <Reveal show={step >= 1} delay={0.7}>
          <p className="mt-6 text-[28px] text-[var(--p-ink2)] max-w-[1180px] leading-snug">{t('closeLine')}</p>
        </Reveal>
      </div>
      <Reveal show={step >= 2} className="absolute end-[110px] top-[226px] text-end">
        <p className="text-[92px] font-extrabold tracking-[0.06em] leading-none">TALAFI</p>
        {/* Arabic dots sit below the baseline: the taller line box keeps them clear of the slogan. */}
        <p className="text-[76px] font-bold leading-[1.45] font-arabic" lang="ar">
          تلافي
        </p>
        <p className="mt-5 text-[34px] font-bold leading-[1.4] text-[var(--p-jade-bright)]">{t('slogan')}</p>
      </Reveal>
      <Reveal show={step >= 2} delay={0.6} className="absolute end-[110px] bottom-[52px]">
        <button onClick={onJudges} className="pres-btn h-12 px-5 rounded-full border border-[var(--p-line)] text-[19px] font-semibold text-[var(--p-ink2)] hover:text-[var(--p-ink)]">
          {t('toJudges')} <kbd className="ms-2 text-[15px] opacity-70">J</kbd>
        </button>
      </Reveal>
    </div>
  );
}
