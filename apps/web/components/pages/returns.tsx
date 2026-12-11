'use client';
import { useI18n } from '@/components/i18n';
import { Dispositions } from '@/components/pages/field';
import { Ltr, Metric, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { StateChip } from '@/components/ui/data';
import { fmtDateTime } from '@/lib/format';
import type { FieldReportRow } from '@/lib/server/services/field';

const OPEN = ['PENDING_INSPECTION', 'QUARANTINED'];

/** Damage and returns: the supervisor's disposition queue plus the decided history. Nothing here adjusts stock. */
export function ReturnsPage({ reports, canDecide }: { reports: FieldReportRow[]; canDecide: boolean }) {
  const { t, locale } = useI18n();
  const open = reports.filter((r) => OPEN.includes(r.status));
  const decided = reports.filter((r) => !OPEN.includes(r.status));
  const held = open.reduce((a, r) => a + r.quantity, 0);
  const unsafe = open.filter((r) => !r.safeToHandle).length;
  const name = (u: { name: string; nameAr: string | null } | null) => (u ? (locale === 'ar' ? u.nameAr ?? u.name : u.name) : '—');
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader title={t('returns.title')} scope={t('returns.scope')} />
      <div className="grid gap-px overflow-hidden rounded-panel border border-border bg-border sm:grid-cols-2 lg:grid-cols-4 [&>*]:bg-surface [&>*]:p-4">
        <Metric label={t('returns.open')} value={open.length} tone={open.length ? 'warning' : 'neutral'} />
        <Metric label={t('returns.held')} value={held} unit={t('returns.units')} hint={t('returns.heldHint')} />
        <Metric label={t('returns.unsafe')} value={unsafe} tone={unsafe ? 'danger' : 'neutral'} />
        <Metric label={t('returns.decided')} value={decided.length} />
      </div>
      <div className="mt-4">
        <Notice tone="info" title={t('returns.ruleTitle')}>{t('returns.rule')}</Notice>
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
        <Dispositions reports={reports} canDecide={canDecide} />
        <Panel title={t('returns.history')} bodyClass="p-0">
          {decided.length === 0 ? <p className="p-4 text-dense text-ink-3">{t('returns.noHistory')}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-dense">
                <thead className="text-meta text-ink-3 text-start">
                  <tr className="border-b border-border">
                    <th className="px-4 py-2 text-start font-semibold">{t('returns.col.item')}</th>
                    <th className="px-4 py-2 text-start font-semibold">{t('returns.col.outcome')}</th>
                    <th className="px-4 py-2 text-start font-semibold">{t('returns.col.people')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {decided.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 align-top"><Ltr className="font-semibold">{r.sku?.code}</Ltr> <span className="text-ink-3">@ <Ltr>{r.locationCode}</Ltr></span><div className="text-meta text-ink-3">{t(`enum.reportKind.${r.kind}`)} · {t('field.units', { n: r.quantity })}</div></td>
                      <td className="px-4 py-3 align-top"><StateChip kind="report" value={r.status} />{r.decisionNote && <div className="mt-1 text-meta text-ink-3">{r.decisionNote}</div>}</td>
                      <td className="px-4 py-3 align-top text-meta text-ink-3">{t('returns.reportedBy', { name: name(r.reportedBy) })}<br />{t('returns.decidedBy', { name: name(r.decidedBy) })}<br />{fmtDateTime(r.createdAt, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
