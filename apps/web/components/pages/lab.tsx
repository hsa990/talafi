'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, inputCls, Label, Notice, PageHeader, Panel, Status } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime } from '@/lib/format';
import type { Experiment, LabView, Paired } from '@/lib/server/services/lab';

const ORDER = ['NONE', 'RANDOM', 'ABC', 'LARGEST_GAP', 'DETERMINISTIC', 'ML_ENHANCED'];
const REGIMES = ['normal', 'peak', 'damage', 'delayed_posting', 'misplaced', 'low_signal'] as const;
const f2 = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2));
const signif = (p: Paired) => p.ci95[0] > 0 || p.ci95[1] < 0;

/** Mean short lines per policy with a 95% interval of the mean (1.96·sd/√n). Lower is better. */
function DotPlot({ e }: { e: Experiment }) {
  const { t } = useI18n();
  const pols = ORDER.filter((p) => e.summary[p]);
  const pts = pols.map((p) => { const s = e.summary[p]!.short_lines!; const h = (1.96 * s.sd) / Math.sqrt(s.n); return { p, m: s.mean, lo: Math.max(0, s.mean - h), hi: s.mean + h }; });
  const max = Math.ceil(Math.max(...pts.map((x) => x.hi)) + 0.5);
  const x = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex flex-col gap-1" role="img" aria-label={t('lab.plotAria')}>
      {pts.map((d) => (
        <div key={d.p} className="grid grid-cols-[170px_1fr_56px] items-center gap-3 h-9">
          <span className={cx('text-dense truncate', d.p === 'DETERMINISTIC' || d.p === 'ML_ENHANCED' ? 'font-semibold text-ink' : 'text-ink-2')}>{t(`policy.${d.p}`)}</span>
          <div className="relative h-full">
            <span className="absolute top-1/2 h-px bg-border-strong" style={{ insetInlineStart: 0, width: '100%' }} aria-hidden />
            <span className="absolute top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-ink-3/50" style={{ insetInlineStart: x(d.lo), width: `calc(${x(d.hi)} - ${x(d.lo)})` }} aria-hidden />
            <span className={cx('absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2 size-3 rounded-full border-2 border-surface', d.p === 'DETERMINISTIC' ? 'bg-primary' : d.p === 'ML_ENHANCED' ? 'bg-accent' : 'bg-ink-3')} style={{ insetInlineStart: x(d.m) }} aria-hidden />
          </div>
          <span className="text-end num text-dense font-semibold">{d.m.toFixed(2)}</span>
        </div>
      ))}
      <div className="grid grid-cols-[170px_1fr_56px] gap-3 text-meta text-ink-3"><span /><div className="flex justify-between num"><span>0</span><span>{max}</span></div><span /></div>
    </div>
  );
}

function PairTable({ rows }: { rows: Paired[] }) {
  const { t } = useI18n();
  return (
    <div tabIndex={0} className="overflow-x-auto">
      <table className="w-full text-dense">
        <thead className="bg-surface-2 text-ink-3"><tr>
          <th className="h-9 px-4 text-start font-semibold">{t('lab.col.comparison')}</th>
          <th className="px-3 text-start font-semibold">{t('lab.col.metric')}</th>
          <th className="px-3 text-end font-semibold">{t('lab.col.diff')}</th>
          <th className="px-3 text-end font-semibold">{t('lab.col.ci')}</th>
          <th className="px-3 text-end font-semibold">{t('lab.col.seeds')}</th>
          <th className="px-4 text-start font-semibold">{t('lab.col.verdict')}</th>
        </tr></thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={i} className="border-t border-border">
              <td className="h-10 px-4">{t(`policy.${p.a}`)} <span className="text-ink-3">{t('lab.vs')}</span> {t(`policy.${p.b}`)}</td>
              <td className="px-3 text-ink-2">{t(`metric.${p.metric}`)}</td>
              <td className="px-3 text-end num font-semibold" dir="ltr">{f2(p.mean_diff)}</td>
              <td className="px-3 text-end num text-ink-2 whitespace-nowrap" dir="ltr">[{f2(p.ci95[0])}, {f2(p.ci95[1])}]</td>
              <td className="px-3 text-end num text-ink-2">{p.a_better_seeds}/{p.n}</td>
              <td className="px-4">{signif(p) ? <Status tone={(p.metric === 'short_lines' || p.metric === 'short_units') === p.mean_diff < 0 ? 'success' : 'warning'}>{t('lab.significant')}</Status> : <Status tone="neutral">{t('lab.notSignificant')}</Status>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LiveForm() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [regime, setRegime] = useState<(typeof REGIMES)[number]>('normal');
  const [seeds, setSeeds] = useState('2');
  const [days, setDays] = useState('7');
  const [budget, setBudget] = useState('90');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.min(3, Math.max(1, Number(seeds) || 1));
    setBusy(true);
    setErr(null);
    try {
      const base = 9000 + Math.floor(Math.random() * 900);
      await api('/api/v1/lab/runs', { body: { seeds: Array.from({ length: n }, (_, i) => base + i), regime, horizonDays: Math.min(14, Math.max(1, Number(days) || 7)), budgetMins: Math.min(480, Math.max(10, Number(budget) || 90)), auditMins: 20, policies: ['NONE', 'LARGEST_GAP', 'DETERMINISTIC', 'ML_ENHANCED'] } });
      toast({ tone: 'success', title: t('lab.liveDone') });
      router.refresh();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={run} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Label htmlFor="l-reg">{t('lab.regime')}</Label><select id="l-reg" className={inputCls} value={regime} onChange={(e) => setRegime(e.target.value as typeof regime)}>{REGIMES.map((r) => <option key={r} value={r}>{t(`regime.${r}`)}</option>)}</select></div>
        <div><Label htmlFor="l-seeds">{t('lab.seeds')}</Label><input id="l-seeds" inputMode="numeric" className={inputCls} value={seeds} onChange={(e) => setSeeds(e.target.value.replace(/\D/g, ''))} /></div>
        <div><Label htmlFor="l-days">{t('lab.days')}</Label><input id="l-days" inputMode="numeric" className={inputCls} value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} /></div>
        <div className="col-span-2"><Label htmlFor="l-budget">{t('lab.budget')}</Label><input id="l-budget" inputMode="numeric" className={inputCls} value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))} /></div>
      </div>
      {err && <Notice tone="danger" title={t('lab.liveFailed')}>{err}</Notice>}
      <Button type="submit" variant="primary" loading={busy}><Play className="size-4" aria-hidden />{busy ? t('lab.running') : t('lab.run')}</Button>
      <p className="text-meta text-ink-3">{t('lab.liveNote')}</p>
    </form>
  );
}

export function LabPage({ data }: { data: LabView }) {
  const { t, locale } = useI18n();
  const s = data.saved?.result;
  const [regime, setRegime] = useState<string>('normal');
  if (!s) return <div className="mx-auto max-w-[90rem]"><PageHeader title={t('lab.title')} /><Panel><EmptyState title={t('lab.emptyTitle')}>{t('lab.emptyBody')}</EmptyState></Panel></div>;
  const normal = s.experiments.normal!;
  const mlDet = normal.paired.find((p) => p.metric === 'short_lines' && p.a === 'ML_ENHANCED' && p.b === 'DETERMINISTIC');
  const detGap = normal.paired.find((p) => p.metric === 'short_lines' && p.a === 'DETERMINISTIC' && p.b === 'LARGEST_GAP');
  const none = normal.summary.NONE?.short_lines?.mean;
  const det = normal.summary.DETERMINISTIC?.short_lines?.mean;
  const e = s.experiments[regime] ?? normal;
  const cfg = normal.config as { horizon_days?: number; budget_mins_per_day?: number; random_audit_mins_per_day?: number };
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader title={t('lab.title')} scope={t('lab.scope', { model: s.model_version, time: fmtDateTime(s.generated_at, locale)! })} />
      <div className="mb-5"><Notice tone="warning" title={t('lab.syntheticTitle')}>{t('lab.syntheticBody')}</Notice></div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="flex flex-col gap-5 min-w-0">
          <Panel bodyClass="p-5 flex flex-col gap-4">
            <h2 className="text-panel font-semibold text-pretty">{t('lab.headline', { none: none!.toFixed(1), det: det!.toFixed(1), n: normal.n_seeds })}</h2>
            <ul className="flex flex-col gap-2 text-body text-ink-2">
              {detGap && <li>{t(signif(detGap) ? 'lab.findGapSig' : 'lab.findGapNot', { d: Math.abs(detGap.mean_diff).toFixed(2), lo: f2(detGap.ci95[0]), hi: f2(detGap.ci95[1]) })}</li>}
              {mlDet && <li className="font-semibold text-ink">{t(signif(mlDet) ? 'lab.findMlSig' : 'lab.findMlNot', { d: f2(mlDet.mean_diff), lo: f2(mlDet.ci95[0]), hi: f2(mlDet.ci95[1]), k: mlDet.a_better_seeds, n: mlDet.n })}</li>}
            </ul>
            <p className="text-dense text-ink-3">{t('lab.setup', { days: cfg.horizon_days ?? 14, budget: cfg.budget_mins_per_day ?? 90, audit: cfg.random_audit_mins_per_day ?? 20 })}</p>
          </Panel>
          <Panel title={t('lab.byPolicy')} bodyClass="p-5 flex flex-col gap-4" actions={
            <div className="w-52"><select aria-label={t('lab.regime')} className={cx(inputCls, 'h-8 text-dense')} value={regime} onChange={(ev) => setRegime(ev.target.value)}>
              {Object.keys(s.experiments).map((r) => <option key={r} value={r}>{t(`regime.${r}`)} ({s.experiments[r]!.n_seeds} {t('lab.seedsShort')})</option>)}
            </select></div>
          }>
            <p className="text-dense text-ink-3">{t('lab.plotNote')}</p>
            <DotPlot e={e} />
          </Panel>
          <Panel title={t('lab.pairedTitle', { regime: t(`regime.${regime}`) })} bodyClass="p-0">
            <PairTable rows={e.paired} />
            <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('lab.pairedNote')}</p>
          </Panel>
          <Panel title={t('lab.budgetTitle')} bodyClass="p-0">
            <div tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-dense">
                <thead className="bg-surface-2 text-ink-3"><tr><th className="h-9 px-4 text-start font-semibold">{t('lab.col.budget')}</th>{['NONE', 'DETERMINISTIC', 'ML_ENHANCED'].map((p) => <th key={p} className="px-3 text-end font-semibold">{t(`policy.${p}`)}</th>)}<th className="px-4 text-end font-semibold">{t('lab.col.mlVsRules')}</th></tr></thead>
                <tbody>
                  {Object.entries(s.budget_sensitivity).sort((a, b) => Number(a[0]) - Number(b[0])).map(([b, x]) => {
                    const p = x.paired.find((q) => q.metric === 'short_lines' && q.a === 'ML_ENHANCED');
                    return (
                      <tr key={b} className="border-t border-border">
                        <td className="h-10 px-4 num">{t('lab.minsPerDay', { n: b })}</td>
                        {['NONE', 'DETERMINISTIC', 'ML_ENHANCED'].map((pol) => <td key={pol} className="px-3 text-end num">{x.summary[pol]?.short_lines?.mean.toFixed(2) ?? '—'}</td>)}
                        <td className="px-4 text-end num text-ink-2" dir="ltr">{p ? `${f2(p.mean_diff)} [${f2(p.ci95[0])}, ${f2(p.ci95[1])}]` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
        <div className="flex flex-col gap-5 min-w-0">
          <Panel title={t('lab.liveTitle')}><LiveForm /></Panel>
          {data.live.length > 0 && (
            <Panel title={t('lab.recentLive')} bodyClass="p-0">
              <ul className="divide-y divide-border">
                {data.live.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-dense flex flex-col gap-1.5">
                    <div className="flex items-center gap-2"><Status tone={r.status === 'COMPLETED' ? 'success' : r.status === 'FAILED' ? 'danger' : 'info'}>{t(`lab.status.${r.status}`)}</Status><span className="text-ink-3">{fmtDateTime(r.createdAt, locale)}</span></div>
                    <p className="text-ink-2">{t(`regime.${String((r.config as { regime?: string }).regime ?? 'normal')}`)} · {((r.config as { seeds?: number[] }).seeds ?? []).length} {t('lab.seedsShort')} · {String((r.config as { horizonDays?: number }).horizonDays)} {t('lab.daysShort')}</p>
                    {r.result?.summary && (
                      <p className="num text-ink-2">{ORDER.filter((p) => r.result!.summary[p]).map((p) => `${t(`policy.${p}`)} ${r.result!.summary[p]!.short_lines!.mean.toFixed(1)}`).join(' · ')}</p>
                    )}
                    {r.error && <p className="text-danger">{r.error}</p>}
                  </li>
                ))}
              </ul>
              <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('lab.liveCaveat')}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
