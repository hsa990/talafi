/**
 * TALAFI symbol: three record strokes (ERP, WMS, shelf) enter from the reading-start side at three heights,
 * converge on one point and become a single decision node. The node is a square turned 45°: one evidence-
 * based decision, not a fourth stock line. `tone="records"` colours the strokes with the record palette.
 */
export function Mark({ size = 24, className, tone = 'mono', title }: { size?: number; className?: string; tone?: 'mono' | 'records'; title?: string }) {
  const c = tone === 'records' ? ['var(--rec-erp, #3d6a92)', 'var(--rec-wms, #2a6656)', 'var(--rec-shelf, #9a6f22)', 'currentColor'] : ['currentColor', 'currentColor', 'currentColor', 'currentColor'];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M2.5 5.5H8.5L15 12" stroke={c[0]} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.5 12H15" stroke={c[1]} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M2.5 18.5H8.5L15 12" stroke={c[2]} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 8.6L22.4 12L19 15.4L15.6 12Z" fill={c[3]} />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="font-extrabold tracking-[0.08em]">TALAFI</span>
      <span aria-hidden className="mx-2 inline-block h-[0.9em] w-px translate-y-[0.12em] bg-current opacity-35" />
      <span className="font-semibold" lang="ar">
        تلافي
      </span>
    </span>
  );
}
