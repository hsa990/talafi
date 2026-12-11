'use client';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import type { Locale } from '@/lib/i18n/core';

/** Logical stage size. Every scene is laid out in these units and scaled to fit, so 1920, 1440 and 1280 wide screens show identical compositions. */
export const STAGE_W = 1600;
export const STAGE_H = 900;
export const EASE = [0.22, 1, 0.36, 1] as const;

export interface SceneCtx {
  locale: Locale;
  rtl: boolean;
  /** Animations collapse to instant when the presenter skips them or the OS asks for reduced motion. */
  instant: boolean;
  dir: 1 | -1;
}
export const SceneContext = createContext<SceneCtx>({ locale: 'en', rtl: false, instant: false, dir: 1 });
export const useScene = () => useContext(SceneContext);

export function Stage({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / STAGE_W, el.clientHeight / STAGE_H));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`overflow-hidden ${className?.includes('absolute') ? '' : 'relative'} ${className ?? ''}`} role="region" aria-label={label}>
      <div
        className="pres-canvas absolute left-1/2 top-1/2"
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale || 0.0001})`, visibility: scale ? 'visible' : 'hidden' }}
      >
        {children}
      </div>
    </div>
  );
}

/** A number that counts up once when it first renders (or changes); instant under skip / reduced motion. */
export function Num({ value, decimals = 0, className, duration = 0.6 }: { value: number | null | undefined; decimals?: number; className?: string; duration?: number }) {
  const { instant } = useScene();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || value === null || value === undefined) return;
    const fmt = (v: number) => v.toFixed(decimals);
    if (instant || reduced) {
      el.textContent = fmt(value);
      from.current = value;
      return;
    }
    const c = animate(from.current, value, { duration, ease: EASE, onUpdate: (v) => (el.textContent = fmt(v)) });
    from.current = value;
    return () => c.stop();
  }, [value, decimals, instant, reduced, duration]);
  if (value === null || value === undefined) return <span className={className}>—</span>;
  return (
    <span ref={ref} className={`num ${className ?? ''}`} dir="ltr">
      {(instant || reduced ? value : 0).toFixed(decimals)}
    </span>
  );
}

/** Fades and lifts content into place when `show` turns true. Direction follows reading order. */
export function Reveal({ show, children, delay = 0, y = 18, x = 0, className, style, as = 'div' }: { show: boolean; children: React.ReactNode; delay?: number; y?: number; x?: number; className?: string; style?: React.CSSProperties; as?: 'div' | 'span' | 'li' | 'p' | 'h1' | 'h2' }) {
  const { instant, dir } = useScene();
  const M = motion[as] as typeof motion.div;
  return (
    <M
      className={className}
      style={style}
      initial={false}
      animate={show ? { opacity: 1, y: 0, x: 0 } : { opacity: 0, y, x: x * dir }}
      transition={instant ? { duration: 0 } : { duration: 0.5, ease: EASE, delay: show ? delay : 0 }}
      aria-hidden={show ? undefined : true}
    >
      {children}
    </M>
  );
}

/** Headline that reveals word by word (Arabic too: words, never letters, so shaping is never broken). */
export function Headline({ text, show = true, className, delay = 0, stagger = 0.045 }: { text: string; show?: boolean; className?: string; delay?: number; stagger?: number }) {
  const { instant } = useScene();
  const words = text.split(' ');
  return (
    <h1 className={className} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={i + w}
          aria-hidden
          className="inline-block"
          initial={false}
          animate={show ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 26, filter: 'blur(6px)' }}
          transition={instant ? { duration: 0 } : { duration: 0.55, ease: EASE, delay: show ? delay + i * stagger : 0 }}
        >
          {w}
          {i < words.length - 1 ? ' ' : ''}
        </motion.span>
      ))}
    </h1>
  );
}

/** Small uppercase-free label used for data provenance on every scene. */
export function Provenance({ kind, children }: { kind: 'illustrative' | 'synthetic' | 'live' | 'replay' | 'target' | 'measured'; children: React.ReactNode }) {
  const tone: Record<string, string> = {
    illustrative: 'border-[var(--p-sand)]/40 text-[var(--p-sand)]',
    synthetic: 'border-[var(--p-jade-bright)]/45 text-[var(--p-jade-bright)]',
    live: 'border-[var(--p-jade-bright)] text-[var(--p-jade-bright)]',
    replay: 'border-[var(--p-amber)] text-[var(--p-amber)]',
    target: 'border-[var(--p-erp)]/60 text-[var(--p-erp)]',
    measured: 'border-[var(--p-ink3)] text-[var(--p-ink2)]',
  };
  return <span className={`inline-flex items-center gap-2 h-8 px-3 rounded-full border text-[17px] font-semibold ${tone[kind]}`}>{children}</span>;
}

/** The brand symbol drawn stroke by stroke (record colours), for the reveal and closing scenes. */
export function DrawnMark({ size = 220, show = true, delay = 0 }: { size?: number; show?: boolean; delay?: number }) {
  const { instant } = useScene();
  const t = (d: number) => (instant ? { duration: 0 } : { duration: 0.65, ease: EASE, delay: show ? delay + d : 0 });
  const p = { strokeWidth: 2.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <motion.path d="M2.5 5.5H8.5L15 12" stroke="var(--p-erp)" {...p} initial={false} animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 }} transition={t(0)} />
      <motion.path d="M2.5 12H15" stroke="var(--p-wms)" {...p} initial={false} animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 }} transition={t(0.12)} />
      <motion.path d="M2.5 18.5H8.5L15 12" stroke="var(--p-shelf)" {...p} initial={false} animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 }} transition={t(0.24)} />
      <motion.path
        d="M19 8.6L22.4 12L19 15.4L15.6 12Z"
        fill="var(--p-ink)"
        initial={false}
        animate={{ scale: show ? 1 : 0.6, opacity: show ? 1 : 0 }}
        style={{ transformOrigin: '19px 12px' }}
        transition={instant ? { duration: 0 } : { type: 'spring', duration: 0.6, bounce: 0.2, delay: show ? delay + 0.85 : 0 }}
      />
    </svg>
  );
}
