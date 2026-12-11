/** TALAFI mark: three record strokes (ERP, WMS, Shelf) converging into one check vertex. */
export function Mark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M3 6h12M3 11h8.5M3 16h5.5l3.5 3.5L21.5 7" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="font-extrabold tracking-[0.02em]">TALAFI</span>
      <span className="ms-1.5 font-semibold opacity-80" lang="ar">
        تلافي
      </span>
    </span>
  );
}
