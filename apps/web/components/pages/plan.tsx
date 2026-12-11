'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, FieldError, inputCls, Label, Ltr, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime, fmtInt } from '@/lib/format';
import type { PlanView } from '@/lib/server/services/planner';

type Plan = NonNullable<PlanView['plan']>;
const POLICIES = ['DETERMINISTIC', 'ML_ENHANCED', 'LARGEST_GAP'] as const;

function clock(planStart: string, min: number, locale: string) {
  const d = new Date(new Date(planStart).getTime() + min * 60000);
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Riyadh' }).format(d);
}

function PlanForm({ data, onDone }: { data: PlanView; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [policy, setPolicy] = useState<(typeof POLICIES)[number]>('DETERMINISTIC');
  const [budget, setBudget] = useState('180');
  const [zone, setZone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const budgetN = Number(budget);
  const budgetErr = !Number.isInteger(budgetN) || budgetN < 4 || budgetN > 960 ? t('plan.err.budget') : null;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (budgetErr) return;
    setBusy(true);
    setErr(null);
    try {
      await api('/api/v1/plans', { body: { policy, budgetMins: budgetN, zone: zone || null } });
      toast({ tone: 'success', title: t('plan.proposed') });
      onDone();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <fieldset>
        <legend className="text-dense font-semibold text-ink mb-2">{t('plan.policy')}</legend>
        <div className="flex flex-col gap-2">
          {POLICIES.map((p) => {
            const disabled = p === 'ML_ENHANCED' && !data.predictions;
            return (
              <label key={p} className={cx('flex gap-3 rounded-control border p-3 cursor-pointer', policy === p ? 'border-primary bg-accent-soft/40' : 'border-border hover:border-border-strong', disabled && 'opacity-55 cursor-not-allowed')}>
                <input type="radio" name="policy" value={p} checked={policy === p} disabled={disabled} onChange={() => setPolicy(p)} className="mt-1 accent-[var(--color-primary)]" />
                <span>
                  <span className="block text-body font-semibold">{t(`plan.policies.${p}.name`)}</span>
                  <span className="block text-dense text-ink-3">{disabled ? t('plan.mlUnavailable') : t(`plan.policies.${p}.help`)}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="budget">{t('plan.budget')}</Label>
          <input id="budget" inputMode="numeric" className={inputCls} value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))} aria-invalid={!!budgetErr} aria-describedby="budget-err" />
          <FieldError id="budget-err">{budgetErr}</FieldError>
        </div>
        <div>
          <Label htmlFor="zone">{t('plan.zone')}</Label>
          <select id="zone" className={inputCls} value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value="">{t('plan.allZones')}</option>
            {data.zones.map((z) => <option key={z} value={z}>{t('plan.zoneN', { z })}</option>)}
          </select>
        </div>
      </div>
      {err && <Notice tone="danger" title={t('plan.notProposed')}>{err}</Notice>}
      <Button type="submit" variant="primary" loading={busy}>{t('plan.propose')}</Button>
      <p className="text-meta text-ink-3">{t('plan.formNote')}</p>
    </form>
  );
}

function Timeline({ plan }: { plan: Plan }) {
  const { t, locale } = useI18n();
  const r = plan.result;
  const span = Math.max(30, Math.ceil(Math.max(...r.schedule.map((s) => s.endMin), 0) / 15) * 15);
  const step = span > 120 ? 30 : 15;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  const byWorker = new Map<string, typeof r.schedule>();
  for (const s of r.schedule) byWorker.set(s.workerId, [...(byWorker.get(s.workerId) ?? []), s]);
  const workers = plan.workers.filter((w) => byWorker.has(w.id));
  if (!workers.length) return null;
  return (
    <div tabIndex={0} className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-[150px_1fr] gap-3 text-meta text-ink-3">
          <span />
          <div className="relative h-5">
            {ticks.filter((m) => m < span).map((m) => <span key={m} className="absolute top-0 -translate-x-1/2 rtl:translate-x-1/2 num" style={{ insetInlineStart: `${(m / span) * 100}%` }}>{clock(r.context.planStartAt, m, locale)}</span>)}
          </div>
        </div>
        {workers.map((w) => {
          const meta = r.context.workerMeta[w.id];
          return (
            <div key={w.id} className="grid grid-cols-[150px_1fr] gap-3 items-center py-1.5 border-t border-border first-of-type:border-0">
              <span className="text-dense font-semibold truncate">{meta ? (locale === 'ar' ? meta.nameAr : meta.name) : '—'}</span>
              <div className="relative h-9 rounded-control bg-surface-2">
                {byWorker.get(w.id)!.map((s) => {
                  const tm = r.context.taskMeta[s.taskId];
                  return (
                    <div key={s.taskId} title={`${tm?.locationCode} · ${tm?.skuCode} · ${clock(r.context.planStartAt, s.startMin, locale)}–${clock(r.context.planStartAt, s.endMin, locale)}`} className="absolute inset-y-1 rounded-[4px] bg-primary text-white text-[10px] font-semibold leading-7 px-1 overflow-hidden whitespace-nowrap border-e border-surface" style={{ insetInlineStart: `${(s.startMin / span) * 100}%`, width: `${((s.endMin - s.startMin) / span) * 100}%` }}>
                      <bdi dir="ltr">{tm?.locationCode}</bdi>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        <p className="mt-2 text-meta text-ink-3">{t('plan.timelineNote', { budget: plan.budgetMins, n: workers.length })}</p>
      </div>
    </div>
  );
}

function Approval({ plan, role }: { plan: Plan; role: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  if (plan.status !== 'DRAFT') return null;
  if (role !== 'SUPERVISOR') return <Notice tone="info" title={t('plan.awaitingTitle')}>{t('plan.awaitingBody')}</Notice>;
  if (plan.isMine) return <Notice tone="info" title={t('plan.ownTitle')}>{t('plan.ownBody')}</Notice>;
  async function act(kind: 'approve' | 'reject') {
    if (kind === 'reject' && reason.trim().length < 5) { setErr(t('orders.err.reason')); return; }
    setBusy(kind);
    setErr(null);
    try {
      const r = await api<{ tasksCreated?: number }>(`/api/v1/plans/${plan.id}/${kind}`, { body: kind === 'approve' ? {} : { reason } });
      toast({ tone: 'success', title: kind === 'approve' ? t('plan.approved', { n: r.tasksCreated ?? 0 }) : t('plan.rejected') });
      router.refresh();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-panel border border-border-strong p-4">
      <p className="text-body font-semibold">{t('plan.decideTitle')}</p>
      <p className="text-dense text-ink-3">{t('plan.decideBody')}</p>
      {rejecting && (
        <div>
          <Label htmlFor="rej">{t('orders.reason')}</Label>
          <textarea id="rej" rows={2} className={cx(inputCls, 'h-auto py-2')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      {err && <Notice tone="danger" title={t('plan.actionFailed')}>{err}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => act('approve')} loading={busy === 'approve'} disabled={rejecting}><Check className="size-4" aria-hidden />{t('plan.approve')}</Button>
        {rejecting ? (
          <Button variant="danger" onClick={() => act('reject')} loading={busy === 'reject'}>{t('plan.confirmReject')}</Button>
        ) : (
          <Button variant="secondary" onClick={() => setRejecting(true)}><X className="size-4" aria-hidden />{t('plan.reject')}</Button>
        )}
      </div>
    </div>
  );
}

/** A mid-shift plan from the shift agent: say exactly what approving it changes on the floor. */
function MidShift({ plan }: { plan: Plan }) {
  const { t, locale } = useI18n();
  const r = plan.result as Plan['result'] & { changes?: { kept: number; reassigned: number; cancelled: string[]; added: number }; agentRunId?: string | null };
  const committed = r.context.coveredByCommitted?.length ?? 0;
  const n = (v: number) => fmtInt(v, locale) ?? String(v);
  const c = r.changes;
  return (
    <Notice
      tone={r.context.mode === 'REPLAN' && c && (c.cancelled.length || c.reassigned) ? 'warning' : 'info'}
      title={t(`plan.mid.${r.context.mode}.title`)}
      action={r.agentRunId ? <a href={`/agent?run=${r.agentRunId}`} className="text-dense font-semibold underline">{t('plan.mid.openRun')}</a> : undefined}
    >
      <span className="block">{t('plan.mid.protects', { total: n(committed + r.coveredLineIds.length), committed: n(committed), added: n(r.coveredLineIds.length) })}</span>
      {r.context.mode === 'REPLAN' && c && <span className="block">{t('plan.mid.changes', { kept: n(c.kept), moved: n(c.reassigned), cancelled: n(c.cancelled.length), added: n(c.added) })}</span>}
      {r.context.mode === 'TOP_UP' && <span className="block">{t('plan.mid.topUpBody')}</span>}
    </Notice>
  );
}

export function PlanPage({ data, role }: { data: PlanView; role: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const plan = data.plan;
  const r = plan?.result;
  const name = (u: { name: string; nameAr: string } | null) => (u ? (locale === 'ar' ? u.nameAr : u.name) : '—');
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader title={t('plan.title')} scope={t('plan.scope')} />
      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)] items-start">
        <Panel title={t('plan.formTitle')}><PlanForm data={data} onDone={() => router.refresh()} /></Panel>
        {!plan || !r ? (
          <Panel bodyClass="p-5 sm:p-6">
            <h2 className="text-panel font-semibold text-ink">{t('plan.emptyTitle')}</h2>
            <p className="mt-1 max-w-[68ch] text-body text-ink-2">{t('plan.emptyBody')}</p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-3">
              {(['what', 'who', 'proof'] as const).map((k) => (
                <div key={k} className="border-t border-border pt-3">
                  <dt className="text-dense font-semibold text-ink">{t(`plan.empty.${k}.title`)}</dt>
                  <dd className="mt-0.5 text-dense text-ink-2">{t(`plan.empty.${k}.body`)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        ) : (
          <div className="flex flex-col gap-5 min-w-0">
            <Panel bodyClass="p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={plan.status === 'APPROVED' ? 'success' : 'warning'}>{t(`enum.plan.${plan.status}`)}</Chip>
                <span className="text-dense text-ink-2">{t(`plan.policies.${plan.policy}.name`)} <span className="text-ink-3">·</span> <Ltr>{plan.solver === 'CPSAT' ? 'OR-Tools CP-SAT' : plan.solver === 'EXACT_TS' ? t('plan.solverExact') : plan.policy === 'LARGEST_GAP' ? t('plan.solverRule') : t('plan.solverGreedy')}</Ltr> <span className="text-ink-3">·</span> {t(`plan.status.${plan.solverStatus}`)}</span>
                <span className="ms-auto text-dense text-ink-3">{t('plan.madeBy', { name: name(plan.createdBy), time: fmtDateTime(plan.createdAt, locale)! })}{plan.approvedBy && ` · ${t('plan.approvedBy', { name: name(plan.approvedBy) })}`}</span>
              </div>
              <h2 className="text-panel font-semibold text-ink text-pretty">{t('plan.headline', { covered: r.coveredLineIds.length, total: r.totalLines, used: r.minutesUsed, budget: plan.budgetMins })}</h2>
              <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-border pt-4">
                <div><dt className="text-meta text-ink-3">{t('plan.m.covered')}</dt><dd className="text-metric font-bold num">{fmtInt(r.coveredLineIds.length, locale)}<span className="text-section text-ink-3 font-semibold"> / {fmtInt(r.totalLines, locale)}</span></dd></div>
                <div><dt className="text-meta text-ink-3">{t('plan.m.baseline')}</dt><dd className="text-metric font-bold num text-ink-2">{fmtInt(r.comparison.largestGap.coveredLines, locale)}</dd></div>
                <div><dt className="text-meta text-ink-3">{t('plan.m.positions')}</dt><dd className="text-metric font-bold num">{fmtInt(r.schedule.length, locale)}</dd></div>
                <div><dt className="text-meta text-ink-3">{t('plan.m.minutes')}</dt><dd className="text-metric font-bold num">{fmtInt(r.minutesUsed, locale)}<span className="text-section text-ink-3 font-semibold"> / {fmtInt(plan.budgetMins, locale)}</span></dd></div>
              </dl>
              <p className="text-dense text-ink-3">{t('plan.baselineNote')}</p>
              {r.fallback && <Notice tone="warning" title={t('plan.fallbackTitle')}>{t('plan.fallbackBody')}</Notice>}
              {r.context.mode && <MidShift plan={plan} />}
              <Approval plan={plan} role={role} />
            </Panel>
            {r.schedule.length > 0 && <Panel title={t('plan.timeline')}><Timeline plan={plan} /></Panel>}
            <Panel title={t('plan.scheduleTitle', { n: r.schedule.length })} bodyClass="p-0">
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full text-dense">
                  <thead className="bg-surface-2 text-ink-3"><tr>
                    <th className="h-9 px-4 text-start font-semibold">{t('plan.col.time')}</th>
                    <th className="px-3 text-start font-semibold">{t('plan.col.who')}</th>
                    <th className="px-3 text-start font-semibold">{t('recon.col.location')}</th>
                    <th className="px-3 text-start font-semibold">{t('tower.col.sku')}</th>
                    <th className="px-4 text-start font-semibold">{t('plan.col.protects')}</th>
                  </tr></thead>
                  <tbody>
                    {[...r.schedule].sort((a, b) => a.startMin - b.startMin).map((s) => {
                      const tm = r.context.taskMeta[s.taskId];
                      return (
                        <tr key={s.taskId} className="border-t border-border align-top">
                          <td className="h-10 py-2.5 px-4 num whitespace-nowrap">{clock(r.context.planStartAt, s.startMin, locale)}–{clock(r.context.planStartAt, s.endMin, locale)}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{name(r.context.workerMeta[s.workerId] ?? null)}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap"><Ltr className="font-semibold">{tm?.locationCode}</Ltr></td>
                          <td className="py-2.5 px-3 whitespace-nowrap"><Ltr>{tm?.skuCode}</Ltr></td>
                          <td className="py-2.5 px-4">
                            {s.linesServed.length ? (
                              <span className="flex flex-wrap gap-1">{s.linesServed.map((l) => { const m = r.context.lineMeta[l]; return <Chip key={l} tone={m?.state === 'CONFIRMED_SHORT' ? 'danger' : 'neutral'}><Ltr>{m?.orderNo}/{m?.lineNo}</Ltr></Chip>; })}</span>
                            ) : <span className="text-ink-3">{t('plan.noLines')}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
            {r.omitted.length > 0 && (() => {
              const RANK: Record<string, number> = { SAFETY_INELIGIBLE: 0, NO_QUALIFIED_WORKER: 1, DEADLINE_UNREACHABLE: 2, BUDGET_OR_CAPACITY: 3, NO_ORDER_LINE_BENEFIT: 4 };
              const shown = [...r.omitted].filter((o) => o.reason !== 'NO_ORDER_LINE_BENEFIT').sort((a, b) => RANK[a.reason]! - RANK[b.reason]!);
              const gapOnly = r.omitted.filter((o) => o.reason === 'NO_ORDER_LINE_BENEFIT');
              return (
                <Panel title={t('plan.omittedTitle', { n: r.omitted.length })} bodyClass="p-0">
                  <ul className="divide-y divide-border">
                    {shown.map((o) => {
                      const tm = r.context.taskMeta[o.taskId];
                      return (
                        <li key={o.taskId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-dense">
                          <Ltr className="font-semibold w-20">{tm?.locationCode}</Ltr>
                          <Ltr className="w-24 text-ink-2">{tm?.skuCode}</Ltr>
                          <Chip tone={o.reason === 'SAFETY_INELIGIBLE' ? 'danger' : 'neutral'}>{t(`plan.omit.${o.reason}`)}</Chip>
                          {o.detail && <span className="text-ink-3">{t(`plan.omitDetail.${o.detail}`) === `plan.omitDetail.${o.detail}` ? '' : t(`plan.omitDetail.${o.detail}`)}</span>}
                        </li>
                      );
                    })}
                  </ul>
                  {gapOnly.length > 0 && (
                    <details className="border-t border-border px-4 py-3 text-dense">
                      <summary className="cursor-pointer font-semibold text-ink-2">{t('plan.gapOnly', { n: gapOnly.length })}</summary>
                      <p className="mt-2 text-ink-3">{t('plan.gapOnlyBody')}</p>
                      <p className="mt-2 flex flex-wrap gap-1.5">{gapOnly.map((o) => <Chip key={o.taskId} tone="neutral"><Ltr>{r.context.taskMeta[o.taskId]?.locationCode}</Ltr></Chip>)}</p>
                    </details>
                  )}
                </Panel>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
