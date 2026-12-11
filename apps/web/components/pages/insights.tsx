'use client';
import { Download } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { cx, PageHeader, Panel } from '@/components/ui/primitives';
import { StateChip } from '@/components/ui/data';
import { ageLabel, fmtInt, fmtPct, fmtSar } from '@/lib/format';
import type { Insights } from '@/lib/server/services/insights';

const STATUS_COLOR: Record<string, string> = { CONFIRMED: 'bg-primary', SUSPECTED: 'bg-warning', UNKNOWN: 'bg-ink-3/40', REJECTED: 'bg-border-strong' };

/** Below this many records a rate is not shown: one count is an anecdote, not an accuracy figure. */
const MIN_N = 20;
function Kpi({ label, value, method, n }: { label: string; value: string | null; method: string; n?: number | null }) {
  const { t, locale } = useI18n();
  if (value !== null && n != null && n < MIN_N) value = null, method = `${t('reports.tooFew', { min: MIN_N })} ${method}`;
  return (
    <div className="flex flex-col gap-1 p-5">
      <span className="text-dense text-ink-3">{label}</span>
      {value === null ? <span className="text-section font-semibold text-ink-3 italic">{t('reports.notMeasured')}</span> : <span className="text-metric font-bold num">{value}</span>}
      <span className="text-meta text-ink-3">{method}{n != null && ` · n = ${fmtInt(n, locale)}`}</span>
    </div>
  );
}

export function InsightsPage({ data, role }: { data: Insights; role: string }) {
  const { t, locale } = useI18n();
  const internal = role !== 'CLIENT_VIEWER';
  const months = [...new Set(data.monthly.map((m) => m.month))].sort();
  const totals = months.map((mo) => data.monthly.filter((m) => m.month === mo).reduce((a, m) => a + m.oversoldLines, 0));
  const max = Math.max(1, ...totals);
  const byCause = Object.entries(data.monthly.reduce<Record<string, { lines: number; adj: number; gross: bigint | null }>>((acc, m) => {
    const k = `${m.rootCause}|${m.causeStatus}`;
    const cur = acc[k] ?? { lines: 0, adj: 0, gross: 0n };
    cur.lines += m.oversoldLines;
    cur.adj += m.adjustmentCount;
    cur.gross = cur.gross === null || m.adjustmentGrossHalalas === null ? null : cur.gross + BigInt(m.adjustmentGrossHalalas);
    acc[k] = cur;
    return acc;
  }, {})).sort((a, b) => b[1].lines - a[1].lines);
  const r = data.readiness;
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader title={t('reports.title')} scope={t('reports.scope')} />
      <Panel bodyClass="p-0">
        <div className={cx('grid divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-border', internal ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2')}>
          <Kpi label={t('reports.kpi.readiness')} value={r ? fmtPct(r.lines ? (r.lines - r.atRisk) / r.lines : null, locale) : null} method={t('reports.method.readiness', { risk: r?.atRisk ?? 0 })} n={r?.lines} />
          {internal && <Kpi label={t('reports.kpi.records')} value={data.recordAgreement ? fmtPct(data.recordAgreement.value, locale) : null} method={t('reports.method.records')} n={data.recordAgreement?.n} />}
          {internal && <Kpi label={t('reports.kpi.counts')} value={data.countAccuracy ? fmtPct(data.countAccuracy.value, locale) : null} method={t('reports.method.counts')} n={data.countAccuracy?.n} />}
          <Kpi label={t('reports.kpi.fill')} value={data.fillRate ? fmtPct(data.fillRate.value, locale) : null} method={t('reports.method.fill')} n={data.fillRate?.n} />
        </div>
      </Panel>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start">
        {internal && (
          <Panel title={t('reports.monthlyTitle')} actions={<a href="/api/v1/insights/monthly" className="press inline-flex items-center gap-1.5 h-8 px-3 rounded-control border border-border-strong text-dense font-semibold hover:bg-surface-2"><Download className="size-4" aria-hidden />{t('common.downloadCsv')}</a>} bodyClass="p-5 flex flex-col gap-4">
            {!months.length ? <p className="text-ink-3">{t('reports.noMonthly')}</p> : (
              <>
                <div className="flex items-end gap-2 h-44" role="img" aria-label={t('reports.chartAria')}>
                  {months.map((mo, i) => (
                    <div key={mo} className="flex-1 flex flex-col items-center gap-1 h-full justify-end" title={`${mo}: ${totals[i]}`}>
                      <span className="text-meta num text-ink-2">{totals[i]}</span>
                      <div className="w-full max-w-10 flex flex-col-reverse rounded-t-[3px] overflow-hidden" style={{ height: `${(totals[i]! / max) * 100}%` }}>
                        {['CONFIRMED', 'SUSPECTED', 'UNKNOWN'].map((st) => {
                          const v = data.monthly.filter((m) => m.month === mo && m.causeStatus === st).reduce((a, m) => a + m.oversoldLines, 0);
                          return v ? <span key={st} className={STATUS_COLOR[st]} style={{ height: `${(v / totals[i]!) * 100}%` }} /> : null;
                        })}
                      </div>
                      <span className="text-meta text-ink-3">{new Date(`${mo}-01T00:00:00Z`).toLocaleDateString(locale === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { month: 'short', timeZone: 'UTC' })}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-meta text-ink-2">{['CONFIRMED', 'SUSPECTED', 'UNKNOWN'].map((st) => <span key={st} className="inline-flex items-center gap-1.5"><span className={cx('size-2.5 rounded-[2px]', STATUS_COLOR[st])} />{t(`reports.cause.${st}`)}</span>)}</div>
                <p className="text-meta text-ink-3">{t('reports.monthlyNote', { from: months[0]!, to: months[months.length - 1]! })}</p>
                <table className="w-full text-dense">
                  <thead className="text-ink-3"><tr className="border-b border-border"><th className="h-8 text-start font-semibold">{t('reports.col.cause')}</th><th className="text-end font-semibold">{t('reports.col.oversold')}</th><th className="text-end font-semibold">{t('reports.col.adjustments')}</th><th className="text-end font-semibold">{t('reports.col.gross')}</th></tr></thead>
                  <tbody>{byCause.map(([k, v]) => { const [cause, st] = k.split('|') as [string, string]; return (
                    <tr key={k} className="border-b border-border last:border-0"><td className="h-9">{t(`cause.${cause}`)} <span className="text-ink-3">· {t(`enum.hyp.${st}`)}</span></td><td className="text-end num">{fmtInt(v.lines, locale)}</td><td className="text-end num">{fmtInt(v.adj, locale)}</td><td className="text-end num">{v.gross === null ? t('common.unknown') : fmtSar(v.gross, locale)}</td></tr>
                  ); })}</tbody>
                </table>
              </>
            )}
          </Panel>
        )}
        <Panel title={t('reports.casesTitle')} bodyClass="p-5 flex flex-col gap-4">
          <dl className="grid grid-cols-3 gap-4">
            <div><dt className="text-meta text-ink-3">{t('reports.open')}</dt><dd className="text-metric font-bold num">{fmtInt(data.cases.open, locale)}</dd></div>
            <div><dt className="text-meta text-ink-3">{t('reports.resolved')}</dt><dd className="text-metric font-bold num">{fmtInt(data.cases.resolved, locale)}</dd></div>
            <div><dt className="text-meta text-ink-3">{t('reports.medianAge')}</dt><dd className="text-section font-bold num mt-1.5">{data.cases.medianAgeHours === null ? '—' : ageLabel(Math.round(data.cases.medianAgeHours), t)}</dd></div>
          </dl>
          <ul className="flex flex-col gap-2">
            {Object.entries(data.cases.byState).sort((a, b) => b[1] - a[1]).map(([s, n]) => (
              <li key={s} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-dense">
                <StateChip kind="case" value={s} />
                <span aria-hidden className="h-1.5 rounded-full bg-surface-2 overflow-hidden"><span className="block h-full rounded-full bg-ink-3/50" style={{ width: `${(n / Math.max(1, data.cases.open + data.cases.resolved)) * 100}%` }} /></span>
                <span className="num font-semibold">{n}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
