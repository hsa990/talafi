import { Mark, Wordmark } from '@/components/brand/mark';

/** Login/demo brand panel: the three-records idea drawn as ledger bars converging on one checked line. */
export function BrandPanel({ slogan, sloganAlt, promise, demoLabel }: { slogan: string; sloganAlt: string; promise: string; demoLabel: string }) {
  return (
    <div className="relative hidden lg:flex flex-col justify-between bg-nav text-nav-ink p-10 overflow-hidden">
      <div className="flex items-center gap-3 text-white">
        <span className="grid place-items-center size-10 rounded-control bg-accent/20 text-accent">
          <Mark size={24} />
        </span>
        <Wordmark className="text-panel" />
      </div>
      <div className="max-w-md">
        <svg viewBox="0 0 360 120" className="w-full max-w-sm mb-10" aria-hidden>
          <g strokeLinecap="round" strokeWidth="10">
            <line x1="10" y1="20" x2="300" y2="20" stroke="#3D6A92" />
            <line x1="10" y1="56" x2="252" y2="56" stroke="#569F8C" />
            <line x1="10" y1="92" x2="210" y2="92" stroke="#9A6F22" />
          </g>
          <g stroke="#E4ECE9" strokeOpacity=".35" strokeWidth="1.5" strokeDasharray="3 5">
            <line x1="210" y1="104" x2="210" y2="8" />
            <line x1="252" y1="104" x2="252" y2="8" />
          </g>
        </svg>
        <p className="text-[2rem] leading-[2.5rem] font-bold tracking-[-0.02em] text-white">{slogan}</p>
        <p className="mt-2 text-panel font-semibold text-nav-muted" lang="ar" dir="rtl">
          {sloganAlt}
        </p>
        <p className="mt-6 text-section leading-7 text-nav-ink/85 max-w-[44ch]">{promise}</p>
      </div>
      <p className="text-meta text-nav-muted">{demoLabel}</p>
    </div>
  );
}
