'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Ban, Check, CircleSlash, Lock, Play, Split, X } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, Ltr, Notice, PageHeader, Panel, type Tone, Status } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime, fmtInt, fmtTime } from '@/lib/format';
import type { AgentView } from '@/lib/server/agent/run';

type Run = NonNullable<AgentView['run']>;
const num = (v: number, l: Parameters<typeof fmtInt>[1]) => fmtInt(v, l) ?? String(v);
type Option = { mode: 'TOP_UP' | 'REPLAN'; protectedLines: number; coveredByCommitted: number; newlyCovered: number; linesInScope: number; minutesUsed: number; budgetMins: number; solver: string; changes: { kept: number; reassigned: number; cancelled: number; added: number } };
type LineRef = { lineId: string; orderNo: string; lineNo: number; skuCode: string; pickStartAt: string; state: string };
type Outcome = { staticLines: number; linesInScope: number; topUp: Option | null; replan: Option | null; choice: 'NONE' | 'TOP_UP' | 'REPLAN'; reason: string; lines?: { gained: LineRef[]; lost: LineRef[] } | null };

const RUN_TONE: Record<string, Tone> = { RUNNING: 'info', PROPOSED: 'warning', NO_ACTION: 'neutral', BLOCKED: 'danger', FAILED: 'danger' };
const EFFECT_TONE: Record<string, Tone> = { READ: 'neutral', ANALYSE: 'info', PROPOSE: 'accent' };

function StepIcon({ kind, status }: { kind: string; status: string }) {
  const base = 'grid place-items-center size-7 rounded-full border shrink-0';
  if (kind === 'DECISION') return <span className={cx(base, 'bg-accent-soft border-accent/40 text-accent-ink')}><Split className="size-3.5" aria-hidden /></span>;
  if (status === 'OK') return <span className={cx(base, 'bg-success-soft border-success/30 text-success')}><Check className="size-3.5" aria-hidden /></span>;
  if (status === 'BLOCKED') return <span className={cx(base, 'bg-warning-soft border-warning/30 text-warning')}><Lock className="size-3.5" aria-hidden /></span>;
  return <span className={cx(base, 'bg-danger-soft border-danger/30 text-danger')}><X className="size-3.5" aria-hidden /></span>;
}

function Steps({ run, fresh }: { run: Run; fresh: Set<number> }) {
  const { t, locale } = useI18n();
  return (
    <ol className="flex flex-col" aria-label={t('agent.stepsLabel')}>
      {run.steps.map((s, i) => {
        const params = { ...s.params } as Record<string, string | number>;
        for (const k of Object.keys(params)) if (typeof params[k] === 'number') params[k] = num(params[k] as number, locale);
        if (s.status === 'BLOCKED') params.role = t(`role.${s.params.role}`);
        if (typeof s.params.solver === 'string') params.solver = s.params.solver === 'CPSAT' ? 'OR\u2011Tools CP\u2011SAT' : s.params.solver === 'EXACT_TS' ? t('plan.solverExact') : t('plan.solverGreedy');
        return (
          <li key={s.seq} className={cx('relative flex gap-3 pb-4', fresh.has(s.seq) && 'agent-step-in')}>
            {i < run.steps.length - 1 && <span aria-hidden className="absolute start-[13px] top-7 bottom-0 w-px bg-border" />}
            <StepIcon kind={s.kind} status={s.status} />
            <div className={cx('min-w-0 flex-1 pt-0.5', s.kind === 'DECISION' && 'rounded-control bg-accent-soft/60 -mt-0.5 px-3 py-2')}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-body font-semibold text-ink">{s.kind === 'DECISION' ? t('agent.decision') : t(`agent.tool.${s.tool}`)}</span>
                {s.effect && <Chip tone={EFFECT_TONE[s.effect] ?? 'neutral'}>{t(`agent.effect.${s.effect}`)}</Chip>}
                {s.status === 'BLOCKED' && <Chip tone="warning">{t('agent.status.BLOCKED_STEP')}</Chip>}
                {s.status === 'FAILED' && <Chip tone="danger">{t('agent.status.FAILED_STEP')}</Chip>}
                {s.kind === 'TOOL' && <span className="ms-auto text-meta text-ink-3 num"><Ltr>{num(s.durationMs, locale)} ms</Ltr></span>}
              </div>
              <p className="text-dense text-ink-2 mt-0.5 text-pretty">{t(s.message, params)}</p>
            </div>
          </li>
        );
      })}
      {run.status === 'RUNNING' && (
        <li className="flex gap-3 items-center text-dense text-ink-3" aria-live="polite">
          <span className="grid place-items-center size-7 rounded-full border border-dashed border-border-strong"><span className="size-2 rounded-full bg-info animate-pulse motion-reduce:animate-none" /></span>
          {t('agent.working')}
        </li>
      )}
    </ol>
  );
}

function Bar({ label, value, total, chosen, hint }: { label: string; value: number; total: number; chosen?: boolean; hint?: string }) {
  const { t, locale } = useI18n();
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className={cx('grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 rounded-control px-3 py-2.5', chosen ? 'bg-accent-soft ring-1 ring-accent/40' : '')}>
      <span className="text-dense font-semibold text-ink flex items-center gap-2">{label}{chosen && <Chip tone="accent">{t('agent.chosen')}</Chip>}</span>
      <span className="text-dense num text-ink"><b className="text-section">{num(value, locale)}</b> <span className={chosen ? 'text-ink-2' : 'text-ink-3'}>/ {num(total, locale)}</span></span>
      <span className="col-span-2 h-2 rounded-full bg-surface-2 overflow-hidden" aria-hidden>
        <span className={cx('block h-full rounded-full', chosen ? 'bg-primary' : 'bg-ink-3/50')} style={{ width: `${pct}%` }} />
      </span>
      {hint && <span className={cx('col-span-2 text-meta', chosen ? 'text-ink-2' : 'text-ink-3')}>{hint}</span>}
    </div>
  );
}

function Lines({ title, list, tone }: { title: string; list: LineRef[]; tone: Tone }) {
  const { locale } = useI18n();
  if (!list.length) return null;
  return (
    <div>
      <h3 className="text-dense font-semibold text-ink mb-1.5">{title}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {list.map((l) => (
          <li key={l.lineId}><Chip tone={tone}><Ltr>{l.orderNo}/{l.lineNo} · {l.skuCode}</Ltr> · {fmtTime(l.pickStartAt, locale)}</Chip></li>
        ))}
      </ul>
    </div>
  );
}

function OutcomeCard({ run }: { run: Run }) {
  const { t, locale } = useI18n();
  const o = run.outcome as Outcome | null;
  if (!o || !('staticLines' in o)) return null;
  const total = o.linesInScope;
  const chosen = o.choice === 'REPLAN' ? o.replan : o.choice === 'TOP_UP' ? o.topUp : null;
  const name = (u: { name: string; nameAr: string } | null | undefined) => (u ? (locale === 'ar' ? u.nameAr : u.name) : '—');
  return (
    <Panel title={t('agent.outcomeTitle')} bodyClass="p-5 flex flex-col gap-4">
      <p className="text-dense text-ink-3 text-pretty">{t('agent.outcomeScope', { total: num(total, locale) })}</p>
      <div className="flex flex-col gap-1.5">
        <Bar label={t('agent.opt.static')} value={o.staticLines} total={total} chosen={o.choice === 'NONE'} hint={t('agent.opt.staticHint')} />
        {o.topUp && <Bar label={t('agent.opt.topUp')} value={o.topUp.protectedLines} total={total} chosen={o.choice === 'TOP_UP'} hint={t('agent.opt.topUpHint', { minutes: num(o.topUp.budgetMins, locale) })} />}
        {o.replan && <Bar label={t('agent.opt.replan')} value={o.replan.protectedLines} total={total} chosen={o.choice === 'REPLAN'} hint={t('agent.opt.replanHint', { kept: num(o.replan.changes.kept, locale), moved: num(o.replan.changes.reassigned, locale), cancelled: num(o.replan.changes.cancelled, locale), added: num(o.replan.changes.added, locale) })} />}
      </div>
      {chosen && (
        <p className="text-body text-ink text-pretty">
          {t('agent.gainLine', { gain: num(chosen.protectedLines - o.staticLines, locale), static: num(o.staticLines, locale), now: num(chosen.protectedLines, locale) })}
        </p>
      )}
      {o.lines && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <Lines title={t('agent.linesGained', { n: o.lines.gained.length })} list={o.lines.gained} tone="success" />
          <Lines title={t('agent.linesLost', { n: o.lines.lost.length })} list={o.lines.lost} tone="danger" />
        </div>
      )}
      {run.plan && (
        <div className="border-t border-border pt-4">
          {run.plan.status === 'DRAFT' && (
            <Notice tone="warning" title={t('agent.handOffTitle')} action={<Link href="/priority" className="text-dense font-semibold underline">{t('agent.reviewPlan')}</Link>}>
              {t('agent.handOffBody')}
            </Notice>
          )}
          {run.plan.status === 'APPROVED' && <Notice tone="success" title={t('agent.approvedTitle')}>{t('agent.approvedBody', { name: name(run.plan.approvedBy), time: fmtDateTime(run.plan.approvedAt, locale)! })}</Notice>}
          {(run.plan.status === 'REJECTED' || run.plan.status === 'SUPERSEDED') && <Notice tone="neutral" title={t(`agent.plan.${run.plan.status}`)} />}
        </div>
      )}
    </Panel>
  );
}

export function AgentPage({ data: initial, role }: { data: AgentView; role: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const seen = useRef(new Set(initial.run?.steps.map((s) => s.seq) ?? []));
  const runIdRef = useRef<string | null>(null);
  // New server data (navigation or router.refresh) replaces local state; adjusted during render, not in an effect.
  const [shown, setShown] = useState(initial);
  if (shown !== initial) {
    setShown(initial);
    setData(initial);
  }

  // While a run executes, poll its persisted steps so each tool call appears as it is recorded.
  useEffect(() => {
    if (!busy) return;
    const h = setInterval(async () => {
      try {
        const v = await api<AgentView>('/api/v1/agent');
        if (!v.run || (runIdRef.current === null && v.run.id === initial.run?.id)) return;
        runIdRef.current = v.run.id;
        const add = new Set(v.run.steps.map((s) => s.seq).filter((n) => !seen.current.has(n)));
        add.forEach((n) => seen.current.add(n));
        setFresh(add);
        setData(v);
      } catch { /* the POST reports errors */ }
    }, 450);
    return () => clearInterval(h);
  }, [busy, initial.run?.id]);

  async function run() {
    setBusy(true);
    seen.current = new Set();
    runIdRef.current = null;
    try {
      await api('/api/v1/agent/runs', { body: {} });
      const v = await api<AgentView>('/api/v1/agent');
      const add = new Set(v.run?.steps.map((s) => s.seq).filter((n) => !seen.current.has(n)) ?? []);
      setFresh(add);
      setData(v);
      router.refresh();
    } catch (x) {
      toast({ tone: 'error', title: t('agent.failed'), detail: errText(t, x) });
    } finally {
      setBusy(false);
    }
  }

  const r = data.run;
  const name = (u: { name: string; nameAr: string } | null | undefined) => (u ? (locale === 'ar' ? u.nameAr : u.name) : '—');
  const sig = data.signals;
  const changed = !!sig && (sig.deferred > 0 || sig.imports > 0 || sig.submitted > 0);
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader
        title={t('agent.title')}
        scope={t('agent.scope')}
        actions={data.run ? <Button variant="primary" onClick={run} loading={busy}><Play className="size-4" aria-hidden />{t('agent.run')}</Button> : undefined}
      />
      {sig && (
        <div className="mb-5">
          <Notice tone={changed ? 'warning' : 'neutral'} title={`${t(`agent.signalsBasis.${sig.basis}`)}: ${changed ? t('agent.signalsTitle').toLowerCase() : t('agent.noSignalsTitle').toLowerCase()}`}>
            {t('agent.signalsBody', { time: fmtTime(sig.since, locale)!, deferred: num(sig.deferred, locale), submitted: num(sig.submitted, locale), imports: num(sig.imports, locale) })}
          </Notice>
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23.75rem] items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {!r ? (
            <Panel bodyClass="p-5 sm:p-6">
              <h2 className="text-panel font-semibold text-ink">{t('agent.emptyTitle')}</h2>
              <p className="mt-1 max-w-[68ch] text-body text-ink-2">{t('agent.emptyBody')}</p>
              <ol className="mt-6 grid gap-4 md:grid-cols-4 md:gap-0" aria-label={t('agent.how.title')}>
                {(['s1', 's2', 's3', 's4'] as const).map((k, i) => (
                  <li key={k} className="relative flex gap-3 md:flex-col md:gap-3 md:pe-5">
                    <span className="flex items-center gap-0 md:w-full">
                      <span className={cx('grid place-items-center size-8 shrink-0 rounded-full text-dense font-bold num', i === 3 ? 'bg-primary text-white' : 'bg-accent-soft text-accent-ink')}>{i + 1}</span>
                      {i < 3 && <span aria-hidden className="hidden md:block h-px flex-1 bg-border-strong ms-2" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-dense font-semibold text-ink">{t(`agent.how.${k}.title`)}</span>
                      <span className="block mt-0.5 text-dense text-ink-2">{t(`agent.how.${k}.body`)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button variant="primary" onClick={run} loading={busy}><Play className="size-4" aria-hidden />{t('agent.run')}</Button>
                <span className="text-dense text-ink-3">{t('agent.how.note')}</span>
              </div>
            </Panel>
          ) : (
            <>
              <Panel title={t('agent.runTitle')} bodyClass="p-5">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <Status tone={RUN_TONE[r.status] ?? 'neutral'}>{t(`agent.status.${r.status}`)}</Status>
                  <span className="text-dense text-ink-3">{t('agent.startedBy', { name: name(r.startedBy), time: fmtTime(r.startedAt, locale)! })}</span>
                </div>
                <Steps run={r} fresh={fresh} />
              </Panel>
              <OutcomeCard run={r} />
            </>
          )}
        </div>
        <div className="flex flex-col gap-5">
          <Panel title={t('agent.toolsTitle')} bodyClass="p-0">
            <ul className="divide-y divide-border">
              {data.tools.map((x) => (
                <li key={x.name} className="flex items-center gap-2 px-4 py-2.5 text-dense">
                  {x.allowed ? <Check className="size-4 text-success shrink-0" aria-hidden /> : <Lock className="size-4 text-warning shrink-0" aria-hidden />}
                  <span className="text-ink">{t(`agent.tool.${x.name}`)}</span>
                  <span className="sr-only">{x.allowed ? t('agent.allowed') : t('agent.notAllowed', { role: t(`role.${role}`) })}</span>
                  <Chip tone={EFFECT_TONE[x.effect] ?? 'neutral'} className="ms-auto">{t(`agent.effect.${x.effect}`)}</Chip>
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-4 py-3">
              <h3 className="text-dense font-semibold text-ink mb-1.5 flex items-center gap-2"><Ban className="size-4 text-ink-3" aria-hidden />{t('agent.neverTitle')}</h3>
              <p className="text-dense text-ink-2 text-pretty">{t('agent.neverBody')}</p>
            </div>
          </Panel>
          <Panel title={t('agent.historyTitle')} bodyClass="p-0">
            {data.runs.length ? (
              <ul className="divide-y divide-border">
                {data.runs.map((x) => (
                  <li key={x.id}>
                    <Link href={`/agent?run=${x.id}`} className={cx('flex items-center gap-2 px-4 py-2.5 text-dense hover:bg-surface-2', r?.id === x.id && 'bg-surface-2')}>
                      <Status tone={RUN_TONE[x.status] ?? 'neutral'}>{t(`agent.status.${x.status}`)}</Status>
                      <span className="text-ink-2 truncate">{x.choice && x.choice !== 'NONE' ? t(`agent.choice.${x.choice}`) : x.status === 'NO_ACTION' ? t('agent.choice.NONE') : ''}</span>
                      <span className="ms-auto text-ink-3 whitespace-nowrap">{name(x.startedBy)} · {fmtTime(x.startedAt, locale)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-dense text-ink-3 flex items-center gap-2"><CircleSlash className="size-4" aria-hidden />{t('agent.noHistory')}</p>
            )}
          </Panel>
          <p className="text-meta text-ink-3 text-pretty px-1">{t('agent.howNote')}</p>
        </div>
      </div>
    </div>
  );
}
