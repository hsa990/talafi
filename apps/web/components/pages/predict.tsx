'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, EmptyState, Ltr, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime, fmtPct } from '@/lib/format';
import type { PredictView } from '@/lib/server/services/predict';

interface Metrics { selected_algorithm?: string; validation_pr_auc?: Record<string, number>; data?: { train: { n: number }; test: { n: number; prevalence: number; label_source: string } }; test?: { pr_auc: number; roc_auc: number; brier: number; brier_prevalence_baseline: number; at_budget?: { budget_fraction: number; k: number; precision: number; recall: number }[] } }

export function PredictPage({ data, canRefresh }: { data: PredictView; canRefresh: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const m = (data.model?.metrics ?? {}) as Metrics;
  const rows = showAll ? data.rows : data.rows.slice(0, 25);
  const fx = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
  async function refresh() {
    setBusy(true);
    try {
      const r = await api<{ count: number }>('/api/v1/predictions/refresh', { body: {} });
      toast({ tone: 'success', title: t('predict.refreshed', { n: r.count }) });
      router.refresh();
    } catch (x) {
      toast({ tone: 'error', title: t('predict.refreshFailed'), detail: errText(t, x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title={t('predict.title')}
        scope={data.asOf ? t('predict.scope', { model: data.modelVersion ?? '', time: fmtDateTime(data.asOf, locale)! }) : t('predict.noScores')}
        actions={canRefresh && <Button onClick={refresh} loading={busy}><RefreshCw className="size-4" aria-hidden />{t('predict.refresh')}</Button>}
      />
      <div className="mb-5"><Notice tone="warning" title={t('predict.syntheticTitle')}>{t('predict.syntheticBody')}</Notice></div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] items-start">
        <Panel title={t('predict.rankTitle')} bodyClass="p-0">
          {!data.rows.length ? <EmptyState title={t('predict.emptyTitle')}>{t('predict.emptyBody')}</EmptyState> : (
            <>
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full text-dense">
                  <thead className="bg-surface-2 text-ink-3"><tr>
                    <th className="h-9 px-4 text-end font-semibold w-12">#</th>
                    <th className="px-3 text-start font-semibold">{t('recon.col.location')}</th>
                    <th className="px-3 text-start font-semibold">{t('tower.col.sku')}</th>
                    <th className="px-3 text-end font-semibold">{t('predict.col.model')}</th>
                    <th className="px-3 text-end font-semibold">{t('predict.col.observed')}</th>
                    <th className="px-3 text-end font-semibold">{t('predict.col.rules')}</th>
                    <th className="px-4 text-start font-semibold">{t('predict.col.drivers')}</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t border-border align-top">
                        <td className="h-11 py-2.5 px-4 text-end num text-ink-3">{r.rank}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap"><Ltr className="font-semibold">{r.locationCode}</Ltr></td>
                        <td className="py-2.5 px-3"><Ltr>{r.skuCode}</Ltr></td>
                        <td className="py-2.5 px-3 text-end">
                          <span className="inline-flex items-center gap-2"><span className="relative w-10 h-1.5 rounded-full bg-surface-2 overflow-hidden" aria-hidden><span className="absolute inset-y-0 start-0 bg-primary" style={{ width: `${Math.round(r.score * 100)}%` }} /></span><span className="num font-semibold w-10">{fmtPct(r.score, locale)}</span></span>
                        </td>
                        <td className="py-2.5 px-3 text-end num text-ink-2">{r.band ? <span title={t('predict.bandHint', { bin: r.band.bin, n: r.band.n })}>{fmtPct(r.band.observed, locale, 0)}</span> : '—'}</td>
                        <td className="py-2.5 px-3 text-end num text-ink-2">{r.ruleScore === null ? '—' : fmtPct(r.ruleScore, locale)}</td>
                        <td className="py-2.5 px-4 text-ink-2 min-w-[240px]">
                          {r.issues.length > 0 && <span className="flex flex-wrap gap-1 mb-1">{r.issues.map((i) => <Chip key={i} tone="warning">{t(`dq.${i}`)}</Chip>)}</span>}
                          {r.drivers.length ? r.drivers.map((d) => t(`feature.${d.feature}`, { v: fx(d.value) })).join(' · ') : <span className="text-ink-3">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.rows.length > 25 && <div className="px-4 py-3 border-t border-border"><Button variant="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? t('predict.showTop') : t('predict.showAll', { n: data.rows.length })}</Button></div>}
              <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('predict.scoreNote')}</p>
            </>
          )}
        </Panel>
        <Panel title={t('predict.cardTitle')} bodyClass="p-5 flex flex-col gap-4 text-dense">
          {!data.model ? <p className="text-ink-3">{t('predict.noModel')}</p> : (
            <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div><dt className="text-meta text-ink-3">{t('predict.version')}</dt><dd className="font-semibold"><Ltr>{data.model.version}</Ltr></dd></div>
                <div><dt className="text-meta text-ink-3">{t('predict.algorithm')}</dt><dd className="font-semibold">{t(`algo.${data.model.algorithm}`)}</dd></div>
                <div><dt className="text-meta text-ink-3">{t('predict.trained')}</dt><dd>{fmtDateTime(data.model.trainedAt, locale)}</dd></div>
                <div><dt className="text-meta text-ink-3">{t('predict.dataMode')}</dt><dd>{t('predict.synthetic')}</dd></div>
              </dl>
              {m.test && m.data && (
                <>
                  <p className="text-ink-2">{t('predict.testOn', { n: m.data.test.n, prev: fmtPct(m.data.test.prevalence, locale)! })}</p>
                  <dl className="grid grid-cols-3 gap-3 border-y border-border py-3">
                    <div><dt className="text-meta text-ink-3">PR-AUC</dt><dd className="text-section font-bold num">{m.test.pr_auc.toFixed(2)}</dd><dd className="text-meta text-ink-3">{t('predict.vsBase', { v: m.data.test.prevalence.toFixed(2) })}</dd></div>
                    <div><dt className="text-meta text-ink-3">ROC-AUC</dt><dd className="text-section font-bold num">{m.test.roc_auc.toFixed(2)}</dd><dd className="text-meta text-ink-3">{t('predict.vsBase', { v: '0.50' })}</dd></div>
                    <div><dt className="text-meta text-ink-3">Brier</dt><dd className="text-section font-bold num">{m.test.brier.toFixed(3)}</dd><dd className="text-meta text-ink-3">{t('predict.vsBase', { v: m.test.brier_prevalence_baseline.toFixed(3) })}</dd></div>
                  </dl>
                  {m.test.at_budget && (
                    <div>
                      <p className="font-semibold mb-1.5">{t('predict.atBudget')}</p>
                      <table className="w-full"><thead className="text-meta text-ink-3"><tr><th className="text-start font-medium py-1">{t('predict.countTop')}</th><th className="text-end font-medium">{t('predict.precision')}</th><th className="text-end font-medium">{t('predict.recall')}</th></tr></thead>
                        <tbody>{m.test.at_budget.slice(0, 4).map((b) => <tr key={b.budget_fraction} className="border-t border-border"><td className="py-1.5 num">{fmtPct(b.budget_fraction, locale)}</td><td className="text-end num">{fmtPct(b.precision, locale)}</td><td className="text-end num">{fmtPct(b.recall, locale)}</td></tr>)}</tbody></table>
                    </div>
                  )}
                  {m.validation_pr_auc && <p className="text-meta text-ink-3">{t('predict.selection', { list: Object.entries(m.validation_pr_auc).map(([k, v]) => `${t(`algo.${k}`)} ${v.toFixed(3)}`).join(', ') })}</p>}
                </>
              )}
              <p className="text-meta text-ink-3">{t('predict.limits')}</p>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
