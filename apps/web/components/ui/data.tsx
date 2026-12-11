'use client';
import { useI18n } from '@/components/i18n';
import { fmtInt, fmtSigned } from '@/lib/format';
import { cx, Chip, Ltr, Status, type Tone } from './primitives';

/** A quantity, or an explicit unknown marker. Never renders unknown as zero. */
export function Qty({ value, unknownLabel, className }: { value: number | null | undefined; unknownLabel?: string; className?: string }) {
  const { t, locale } = useI18n();
  const s = fmtInt(value, locale);
  if (s === null)
    return (
      <span className={cx('text-unknown italic', className)} title={t('common.unknownHint')}>
        {unknownLabel ?? t('common.unknown')}
      </span>
    );
  return <span className={cx('num', className)}>{s}</span>;
}
export function Delta({ value, className }: { value: number | null | undefined; className?: string }) {
  const { t, locale } = useI18n();
  const s = fmtSigned(value, locale);
  if (s === null) return <span className={cx('text-unknown italic', className)}>{t('common.notComparable')}</span>;
  return <span className={cx('num font-semibold', value === 0 ? 'text-ink-3' : 'text-warning', className)}><Ltr>{s}</Ltr></span>;
}

/**
 * Signature element: ERP, WMS and Shelf as three ledger bars on one shared scale with signed gaps.
 * Missing / non-comparable values are outlined empty bars with words, never zero-length bars.
 */
export function ThreeTruths({ erp, wms, shelf, shelfState, compact }: { erp: number | null; wms: number | null; shelf: number | null; shelfState?: 'NOT_COUNTED' | 'STALE' | 'PARTIAL' | null; compact?: boolean }) {
  const { t, locale } = useI18n();
  const known = [erp, wms, shelf].filter((v): v is number => v !== null);
  const max = Math.max(1, ...known);
  const rows: { key: string; label: string; value: number | null; color: string; gap: number | null; missing: string }[] = [
    { key: 'erp', label: t('truths.erp'), value: erp, color: 'bg-erp', gap: null, missing: t('truths.noErp') },
    { key: 'wms', label: t('truths.wms'), value: wms, color: 'bg-wms', gap: erp !== null && wms !== null ? wms - erp : null, missing: t('truths.noWms') },
    {
      key: 'shelf',
      label: t('truths.shelf'),
      value: shelf,
      color: 'bg-shelf',
      gap: wms !== null && shelf !== null ? shelf - wms : null,
      missing: shelfState === 'STALE' ? t('truths.stale') : shelfState === 'PARTIAL' ? t('truths.partial') : t('truths.notCounted'),
    },
  ];
  return (
    <div className={cx('grid', compact ? 'gap-0.5 w-[14.25rem]' : 'gap-1.5')} role="group" aria-label={t('truths.aria')}>
      {rows.map((r) => (
        <div key={r.key} className={cx('grid items-center gap-2', compact ? 'grid-cols-[2.5rem_4.5rem_1fr] h-4' : 'grid-cols-[3.25rem_1fr_auto]')}>
          <span className={cx('font-semibold text-ink-2', compact ? 'text-[11px] leading-none' : 'text-meta')}>{r.label}</span>
          <div className={cx('relative', compact ? 'h-2' : 'h-3.5')}>
            {r.value === null ? (
              <div className="absolute inset-0 rounded-[3px] border border-dashed border-unknown/60" aria-hidden />
            ) : (
              <div className={cx('absolute inset-y-0 start-0 rounded-[3px]', r.color)} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} aria-hidden />
            )}
          </div>
          <span className={cx('flex items-center gap-1.5 text-dense whitespace-nowrap', compact ? 'justify-start leading-none' : 'justify-end min-w-[5.5rem]')}>
            {r.value === null ? (
              <span className="text-unknown italic">{r.missing}</span>
            ) : (
              <>
                <span className="num font-semibold text-ink">{fmtInt(r.value, locale)}</span>
                {r.gap !== null && r.gap !== 0 && (
                  <span className={cx('num text-meta font-semibold', r.gap < 0 ? 'text-danger' : 'text-warning')}>
                    <Ltr>{fmtSigned(r.gap, locale)}</Ltr>
                  </span>
                )}
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

export const LINE_TONE: Record<string, Tone> = {
  CONFIRMED_SHORT: 'danger',
  PICK_LOCATION_SHORT: 'danger',
  POSSIBLE_EXPOSURE: 'warning',
  UNKNOWN: 'unknown',
  UNVERIFIED: 'neutral',
  READY_VERIFIED: 'success',
  STAGED: 'info',
};
export const CLASS_TONE: Record<string, Tone> = {
  MATCHED: 'success',
  PENDING_POSTING: 'info',
  OVERDUE_POSTING: 'warning',
  SUSPECTED_DUPLICATE: 'warning',
  CONFIRMED_DIGITAL_DISCREPANCY: 'danger',
  MISSING_IN_ERP: 'unknown',
  MISSING_IN_WMS: 'unknown',
  NON_COMPARABLE: 'unknown',
};
export const PHYS_TONE: Record<string, Tone> = { NONE: 'unknown', MATCHED: 'success', MISMATCH: 'danger', STALE: 'unknown', PARTIAL: 'unknown', NOT_IN_WMS: 'warning' };
export const CASE_TONE: Record<string, Tone> = {
  OPEN: 'warning',
  TRIAGED: 'warning',
  VERIFICATION_ASSIGNED: 'info',
  EVIDENCE_RECEIVED: 'info',
  INVESTIGATION: 'info',
  CORRECTION_PROPOSED: 'accent',
  AWAITING_APPROVAL: 'accent',
  SOURCE_ACTION_PENDING: 'accent',
  ACK_RECEIVED: 'accent',
  REVERIFIED: 'success',
  RESOLVED: 'success',
  PARTIALLY_RESOLVED: 'warning',
  BLOCKED_CLIENT_DECISION: 'danger',
  CANCELLED: 'neutral',
};

export function StateChip({ kind, value, emphasis }: { kind: 'line' | 'class' | 'phys' | 'case' | 'task' | 'report'; value: string; emphasis?: boolean }) {
  const { t } = useI18n();
  const map = kind === 'line' ? LINE_TONE : kind === 'class' ? CLASS_TONE : kind === 'phys' ? PHYS_TONE : kind === 'case' ? CASE_TONE : {};
  const tone: Tone = map[value] ?? (value === 'SUBMITTED' || value === 'RELEASED_SELLABLE' ? 'success' : value === 'DEFERRED_SAFETY' || value === 'QUARANTINED' ? 'warning' : value === 'PENDING_INSPECTION' ? 'info' : 'neutral');
  return emphasis ? <Chip tone={tone}>{t(`enum.${kind}.${value}`)}</Chip> : <Status tone={tone}>{t(`enum.${kind}.${value}`)}</Status>;
}
