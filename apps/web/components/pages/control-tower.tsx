'use client';
import Link from 'next/link';
import { ArrowUpRight, ClipboardList, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Chip, cx, EmptyState, Ltr, PageHeader, Panel, Status } from '@/components/ui/primitives';
import { LINE_TONE, Qty, StateChip, ThreeTruths } from '@/components/ui/data';
import { ageLabel, fmtDateTime, fmtInt, fmtTime } from '@/lib/format';
import type { ControlTowerData } from '@/lib/server/services/dashboard';

const ORDER = ['CONFIRMED_SHORT', 'PICK_LOCATION_SHORT', 'POSSIBLE_EXPOSURE', 'UNKNOWN', 'UNVERIFIED', 'READY_VERIFIED', 'STAGED'] as const;
const BAR: Record<string, string> = {
  CONFIRMED_SHORT: 'bg-danger',
  PICK_LOCATION_SHORT: 'bg-[#c4554b]',
  POSSIBLE_EXPOSURE: 'bg-[#c98a1e]',
  UNKNOWN: 'bg-[repeating-linear-gradient(135deg,#c9cfd5_0_4px,#eef0f2_4px_8px)]',
  UNVERIFIED: 'bg-border-strong',
  READY_VERIFIED: 'bg-success',
  STAGED: 'bg-info',
};

function Readiness({ d }: { d: ControlTowerData }) {
  const { t, locale } = useI18n();
  const rows = d.exposure.atRisk;
  const counts: Record<string, number> = Object.fromEntries(ORDER.map((s) => [s, 0]));
  const s = d.exposure.summary;
  counts.CONFIRMED_SHORT = s.confirmedShortLines;
  counts.PICK_LOCATION_SHORT = s.pickLocationShortLines;
  counts.POSSIBLE_EXPOSURE = s.possibleExposureLines;
  counts.UNKNOWN = s.unknownLines;
  counts.UNVERIFIED = s.unverifiedLines;
  counts.READY_VERIFIED = s.readyVerifiedLines;
  counts.STAGED = s.stagedLines;
  const total = s.lines || 1;
  return (
    <section className="bg-surface border border-border rounded-panel p-5" aria-labelledby="ready-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="ready-title" className="text-panel font-semibold text-ink max-w-[60ch]">
          {t('tower.readinessHeadline', { risk: s.atRiskLines, total: s.lines })}
        </h2>
        <p className="text-body text-ink-2">
          {s.confirmedShortUnits > 0 ? (
            <span className="font-semibold text-danger">{t('tower.shortUnits', { n: fmtInt(s.confirmedShortUnits, locale)! })}</span>
          ) : (
            t('tower.noConfirmedShort')
          )}
        </p>
      </div>
      <div className="bar-grow mt-4 flex h-3 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t('tower.readinessAria')}>
        {ORDER.filter((k) => counts[k]! > 0).map((k) => (
          <div key={k} className={cx('h-full first:rounded-s-full last:rounded-e-full border-e-2 border-surface last:border-e-0', BAR[k])} style={{ width: `${(counts[k]! / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {ORDER.map((k) => (
          <li key={k} className="flex items-center gap-2 text-dense text-ink-2">
            <span className={cx('size-2.5 rounded-[3px]', BAR[k])} aria-hidden />
            {t(`enum.line.${k}`)} <span className="num font-semibold text-ink">{counts[k]}</span>
          </li>
        ))}
      </ul>
      {!rows.length && d.exposure.available && <p className="mt-3 text-dense text-ink-3">{t('tower.noRisk')}</p>}
    </section>
  );
}

export function ControlTowerView({ data: d, role }: { data: ControlTowerData; role: string }) {
  const { t, locale } = useI18n();
  const canPlan = role !== 'TENANT_ADMIN';
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader
        title={t('tower.title')}
        scope={d.run ? t('tower.scope', { time: fmtDateTime(d.now, locale)!, cutoff: fmtDateTime(d.run.cutoffAt, locale)! }) : t('tower.noRunScope')}
        actions={
          canPlan && (
            <Link href="/priority" className="press inline-flex items-center gap-2 h-9 px-4 rounded-control bg-primary text-white text-body font-semibold hover:bg-primary-hover">
              <ClipboardList className="size-4" aria-hidden />
              {t('tower.planCta')}
            </Link>
          )
        }
      />
      {!d.run ? (
        <Panel>
          <EmptyState title={t('tower.emptyTitle')} action={<Link className="text-accent-ink font-semibold underline" href="/reconciliation">{t('tower.emptyCta')}</Link>}>
            {t('tower.emptyBody')}
          </EmptyState>
        </Panel>
      ) : (
        <div className="flex flex-col gap-5">
          <Readiness d={d} />
          <div className="grid gap-5 items-start xl:grid-cols-[minmax(0,1fr)_21.25rem]">
            <Panel
              id="risk"
              title={t('tower.riskTitle')}
              actions={
                <Link href="/orders" className="inline-flex items-center gap-1 text-dense font-semibold text-accent-ink hover:underline">
                  {t('tower.allOrders')} <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                </Link>
              }
              bodyClass="p-0"
            >
              {d.exposure.atRisk.length === 0 ? (
                <EmptyState icon={<ShieldCheck className="size-6" />} title={t('tower.noRiskTitle')}>
                  {t('tower.noRisk')}
                </EmptyState>
              ) : (
                <div tabIndex={0} className="overflow-x-auto scroll-quiet">
                  <table className="w-full text-dense">
                    <caption className="sr-only">{t('tower.riskTitle')}</caption>
                    <thead className="bg-surface-2 text-ink-3">
                      <tr className="text-start">
                        <th scope="col" className="h-9 px-4 text-start font-semibold">{t('tower.col.order')}</th>
                        <th scope="col" className="px-3 text-start font-semibold">{t('tower.col.sku')}</th>
                        <th scope="col" className="px-3 text-end font-semibold">{t('tower.col.qty')}</th>
                        <th scope="col" className="px-3 text-start font-semibold">{t('tower.col.state')}</th>
                        <th scope="col" className="px-4 text-start font-semibold w-[260px]">{t('tower.col.records')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.exposure.atRisk.slice(0, 8).map((r) => (
                        <tr key={r.lineId} className={cx('border-t border-border align-middle', r.state === 'CONFIRMED_SHORT' ? 'bg-danger-soft/40' : '')}>
                          <td className="h-[60px] px-4 whitespace-nowrap">
                            <Link href={`/orders?line=${r.lineId}`} className="font-semibold text-ink hover:text-accent-ink hover:underline">
                              <Ltr>{r.orderNo}</Ltr>
                            </Link>
                            <span className="text-ink-3"> · {t('common.lineN', { n: r.lineNo })}</span>
                            <span className="block text-meta text-ink-3">{t('tower.pickAt', { time: fmtTime(r.pickStartAt, locale)! })}</span>
                          </td>
                          <td className="px-3">
                            <Ltr className="font-semibold text-ink">{r.skuCode}</Ltr>
                            <span className="block text-meta text-ink-3 truncate max-w-[170px]">{locale === 'ar' ? r.skuNameAr : r.skuName}</span>
                          </td>
                          <td className="px-3 text-end num font-semibold">
                            <Qty value={r.qty} />
                            {r.shortQty > 0 && <span className="block text-meta font-semibold text-danger whitespace-nowrap">{t('tower.shortN', { n: r.shortQty })}</span>}
                          </td>
                          <td className="px-3">
                            <Status tone={LINE_TONE[r.state]}>{t(`enum.line.${r.state}`)}</Status>
                          </td>
                          <td className="px-4 py-2">
                            <ThreeTruths compact erp={r.erp} wms={r.wms} shelf={r.shelf} shelfState={r.physicalState === 'STALE' ? 'STALE' : r.physicalState === 'PARTIAL' ? 'PARTIAL' : 'NOT_COUNTED'} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {d.exposure.atRisk.length > 8 && (
                    <p className="px-4 py-3 border-t border-border text-dense text-ink-3">
                      {t('tower.moreRisk', { n: d.exposure.atRisk.length - 8 })}{' '}
                      <Link href="/orders?filter=risk" className="font-semibold text-accent-ink underline">{t('tower.showAll')}</Link>
                    </p>
                  )}
                </div>
              )}
            </Panel>

            <div className="flex flex-col gap-5 min-w-0">
              <Panel title={t('tower.recordsTitle')} actions={<Link href="/reconciliation" className="text-dense font-semibold text-accent-ink hover:underline">{t('tower.openReport')}</Link>}>
                <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-dense">
                  {Object.entries(d.run.totals.byClass)
                    .filter(([k, v]) => v > 0 && k !== 'MATCHED')
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt><StateChip kind="class" value={k} /></dt>
                        <dd className="num font-semibold text-ink text-end">{v}</dd>
                      </div>
                    ))}
                  <div className="contents">
                    <dt className="pt-2 border-t border-border text-ink-2">{t('tower.matchedSkus')}</dt>
                    <dd className="pt-2 border-t border-border num font-semibold text-end">{d.run.totals.byClass.MATCHED ?? 0} / {d.run.totals.rows}</dd>
                  </div>
                </dl>
              </Panel>

              <Panel title={t('tower.casesTitle', { n: d.cases.open })} actions={<Link href="/exceptions" className="text-dense font-semibold text-accent-ink hover:underline">{t('tower.openQueue')}</Link>} bodyClass="p-0">
                {d.cases.awaitingApproval > 0 && <p className="px-4 pt-3 text-dense font-semibold text-accent-ink">{t('tower.awaitingApproval', { n: d.cases.awaitingApproval })}</p>}
                <ul className="divide-y divide-border">
                  {d.cases.oldest.map((c) => (
                    <li key={c.id}>
                      <Link href={`/exceptions/${c.id}`} className="flex items-center gap-3 px-4 h-12 hover:bg-surface-2">
                        <Ltr className="text-dense font-semibold text-ink w-16 shrink-0">{c.caseNo}</Ltr>
                        <span className="min-w-0 flex-1 truncate text-dense text-ink-2"><Ltr>{c.skuCode}</Ltr> · {t(`enum.class.${c.title.split(' ')[1]}`)}</span>
                        <span className="text-meta text-ink-3 whitespace-nowrap">{ageLabel(c.ageHours, t)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel title={t('tower.verificationTitle')} actions={<Link href="/priority" className="text-dense font-semibold text-accent-ink hover:underline">{t('tower.openPlanner')}</Link>}>
                {d.plan ? (
                  <div className="text-dense text-ink-2">
                    <p>
                      <StateChip kind="task" value={`PLAN_${d.plan.status}`} />{' '}
                      <span className="ms-1">{t('tower.planLine', { covered: d.plan.covered, total: d.plan.total, mins: d.plan.minutes, budget: d.plan.budget })}</span>
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                      {['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'DEFERRED_SAFETY'].map((s) => (
                        <li key={s}>
                          {t(`enum.task.${s}`)} <span className="num font-semibold text-ink">{d.tasks[s] ?? 0}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-dense text-ink-2">{t('tower.noPlan')}</p>
                )}
                <div className="mt-4 pt-3 border-t border-border text-dense">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{t('nav.agent')}</span>
                    <Link href={d.agent ? `/agent?run=${d.agent.id}` : '/agent'} className="font-semibold text-accent-ink hover:underline">{t('tower.agentOpen')}</Link>
                  </div>
                  {d.agent ? (
                    <p className="mt-1 text-ink-2">
                      <Status tone={d.agent.status === 'PROPOSED' ? 'accent' : d.agent.status === 'FAILED' ? 'danger' : 'neutral'}>{t(`agent.status.${d.agent.status}`)}</Status>
                      {d.agent.staticLines !== null && d.agent.protectedLines !== null && d.agent.linesInScope !== null && (
                        <span className="block mt-0.5">{t('tower.agentLine', { from: d.agent.staticLines, to: d.agent.protectedLines, total: d.agent.linesInScope })}</span>
                      )}
                    </p>
                  ) : (
                    <p className="mt-1 text-ink-3">{t('tower.agentNone')}</p>
                  )}
                </div>
              </Panel>

              {d.reports.length > 0 && (
                <Panel title={t('tower.fieldTitle')}>
                  <ul className="flex flex-col gap-2 text-dense">
                    {d.reports.map((r) => (
                      <li key={r.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
                        <span className="text-ink-2">
                          {t(`enum.reportKind.${r.kind}`)} · <Ltr className="font-semibold text-ink">{r.skuCode}</Ltr> · <span className="num">{r.quantity}</span>
                        </span>
                        <StateChip kind="report" value={r.status} />
                        {!r.sourceAck && r.kind === 'DAMAGE' && <span className="col-span-2 text-meta text-warning">{t('tower.noSourceAck')}</span>}
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
