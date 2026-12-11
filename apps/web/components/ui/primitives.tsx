import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

export function cx(...a: (string | false | null | undefined)[]) {
  return a.filter(Boolean).join(' ');
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover border border-primary',
  secondary: 'bg-surface text-ink border border-border-strong hover:bg-surface-2',
  ghost: 'bg-transparent text-ink-2 border border-transparent hover:bg-surface-2 hover:text-ink',
  danger: 'bg-danger text-white border border-danger hover:brightness-110',
  quiet: 'bg-transparent text-accent-ink border border-transparent hover:underline px-0!',
};
export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }>(function Button(
  { variant = 'secondary', size = 'md', loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'press inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap select-none disabled:opacity-50 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-8 px-3 text-dense' : size === 'lg' ? 'h-12 px-5 text-section' : 'h-9 px-4 text-body',
        BTN[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
      {children}
    </button>
  );
});

export type Tone = 'danger' | 'warning' | 'success' | 'info' | 'unknown' | 'neutral' | 'accent';
const TONE: Record<Tone, string> = {
  danger: 'bg-danger-soft text-danger border-danger/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  success: 'bg-success-soft text-success border-success/25',
  info: 'bg-info-soft text-info border-info/25',
  unknown: 'bg-unknown-soft text-unknown border-unknown/50 border-dashed',
  neutral: 'bg-surface-2 text-ink-2 border-border',
  accent: 'bg-accent-soft text-accent-ink border-accent/30',
};
export function Chip({ tone = 'neutral', children, className, title }: { tone?: Tone; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 h-6 px-2 rounded-chip border text-meta font-semibold whitespace-nowrap', TONE[tone], className)}>
      {children}
    </span>
  );
}

/**
 * Status indicator for dense views (tables, lists): a dot plus the label in the tone's ink, no fill or border.
 * Filled Chips stay for the few places a state must stand out on its own.
 */
const DOT: Record<Tone, string> = {
  danger: 'bg-danger', warning: 'bg-[#c98a1b]', success: 'bg-success', info: 'bg-info', unknown: 'border border-dashed border-unknown bg-transparent', neutral: 'bg-ink-3/60', accent: 'bg-accent',
};
const STATUS_INK: Record<Tone, string> = {
  danger: 'text-danger', warning: 'text-warning', success: 'text-success', info: 'text-info', unknown: 'text-unknown', neutral: 'text-ink-2', accent: 'text-accent-ink',
};
export function Status({ tone = 'neutral', children, className, title }: { tone?: Tone; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1.5 text-dense font-medium whitespace-nowrap', STATUS_INK[tone], className)}>
      <span aria-hidden className={cx('size-2 shrink-0 rounded-full', DOT[tone])} />
      {children}
    </span>
  );
}

/** Isolate IDs, SKUs and numbers as LTR inside RTL text. Codes never break across lines. */
export function Ltr({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <bdi dir="ltr" className={cx('whitespace-nowrap', className)}>
      {children}
    </bdi>
  );
}

export function Panel({ title, actions, children, className, bodyClass, id }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClass?: string; id?: string }) {
  return (
    <section id={id} className={cx('bg-surface border border-border rounded-panel min-w-0', className)} aria-labelledby={title && id ? `${id}-title` : undefined}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 px-4 h-12 border-b border-border">
          {title && (
            <h2 id={id ? `${id}-title` : undefined} className="text-section font-semibold text-ink truncate">
              {title}
            </h2>
          )}
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>
      )}
      <div className={cx(bodyClass ?? 'p-4')}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, scope, actions }: { title: React.ReactNode; scope?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
      <div className="min-w-0">
        <h1 className="text-page font-bold tracking-[-0.02em] text-ink">{title}</h1>
        {scope && <p className="mt-1 text-body text-ink-3">{scope}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', icon, title, children, action }: { tone?: Tone; icon?: React.ReactNode; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-panel border px-4 py-3', TONE[tone])}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1 text-body">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title ? 'mt-0.5' : '', 'text-ink-2')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 px-4 py-8">
      {icon && <span className="text-ink-3">{icon}</span>}
      <p className="text-section font-semibold text-ink">{title}</p>
      {children && <div className="max-w-prose text-body text-ink-2">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Metric({ label, value, unit, hint, tone }: { label: React.ReactNode; value: React.ReactNode; unit?: React.ReactNode; hint?: React.ReactNode; tone?: Tone }) {
  const color = tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : 'text-ink';
  return (
    <div className="min-w-0">
      <p className="text-dense text-ink-3">{label}</p>
      <p className={cx('mt-1 text-[1.75rem] leading-8 font-bold tracking-[-0.02em] num', color)}>
        {value}
        {unit && <span className="ms-1 text-body font-semibold text-ink-3">{unit}</span>}
      </p>
      {hint && <p className="mt-1 text-meta text-ink-3">{hint}</p>}
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-surface px-1 text-[11px] font-semibold text-ink-3">{children}</kbd>;
}

export const Label = ({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="block text-dense font-semibold text-ink mb-1.5">
    {children}
    {hint && <span className="ms-1 font-normal text-ink-3">{hint}</span>}
  </label>
);
export const inputCls =
  'w-full h-10 rounded-control border border-border-strong bg-surface px-3 text-body text-ink placeholder:text-ink-3 hover:border-ink-3 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-0 aria-[invalid=true]:border-danger disabled:bg-surface-2';
export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-dense text-danger">
      {children}
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('rounded-chip bg-surface-2', className)} />;
}
