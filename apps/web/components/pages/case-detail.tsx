'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Download, FlaskConical } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, FieldError, inputCls, Label, Ltr, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { Delta, StateChip, ThreeTruths } from '@/components/ui/data';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime, fmtInt, fmtSar, fmtSigned } from '@/lib/format';
import { downloadInstructions } from './cases';

type Person = { id: string; name: string; nameAr: string } | null;
interface Detail {
  case: { id: string; caseNo: string; title: string; state: string; priority: number; version: number; rootCauseCode: string | null; rootCauseStatus: string; openedAt: string; resolvedAt: string | null };
  sku: { code: string; name: string; nameAr: string; uom: string; unitCostHalalas: number | null } | null;
  reconRow: { erpQty: number | null; wmsQty: number | null; physicalQty: number | null; erpWmsDelta: number | null; physicalState: string; classification: string; reasons: { code: string; params?: Record<string, string | number> }[] } | null;
  hypotheses: { id: string; code: string; status: string; score: number; evidence: { eventIds?: string[]; countIds?: string[] }; missingInfo: string[] }[];
  timeline: { id: string; kind: string; fromState: string | null; toState: string | null; note: string | null; createdAt: string; actor: Person }[];
  proposals: { id: string; source: string; deltaQty: number; reason: string; status: string; locationCode: string | null; proposedBy: Person; approvedBy: Person; decisionReason: string | null; ackMode: string | null; createdAt: string }[];
  tasks: { id: string; status: string; locationCode: string | null; assignedTo: Person; dueAt: string | null; deferReason: string | null }[];
  counts: { id: string; observedQty: number; systemQtyAtCount: number | null; countedAt: string; locationCode: string | null; countedBy: Person }[];
  reports: { id: string; kind: string; status: string; quantity: number; locationCode: string | null }[];
  events: { id: string; source: string; sourceEventId: string; businessRef: string | null; type: string; quantity: number; effectiveAt: string; locationCode: string | null }[];
  openingRow: { erpQty: number | null; wmsQty: number | null; physicalQty: number | null; runId: string } | null;
  latestRunCutoff: string | null;
  facts: { remainingShortUnits: number; hasApprovedProposal: boolean; hasAcknowledgment: boolean };
  actions: { to: string; requiresReason: boolean; blockedBy: string | null }[];
}

const LIFECYCLE = ['OPEN', 'TRIAGED', 'VERIFICATION_ASSIGNED', 'EVIDENCE_RECEIVED', 'INVESTIGATION', 'CORRECTION_PROPOSED', 'AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'ACK_RECEIVED', 'REVERIFIED', 'RESOLVED'];
const SPECIAL: Record<string, string> = { 'AWAITING_APPROVAL>SOURCE_ACTION_PENDING': 'approve', 'AWAITING_APPROVAL>INVESTIGATION': 'reject', 'CORRECTION_PROPOSED>INVESTIGATION': 'withdraw', 'ACK_RECEIVED>INVESTIGATION': 'reopenInvestigation', 'EVIDENCE_RECEIVED>VERIFICATION_ASSIGNED': 'recount', 'VERIFICATION_ASSIGNED>TRIAGED': 'unassign' };

function Lifecycle({ state }: { state: string }) {
  const { t } = useI18n();
  const terminal = ['PARTIALLY_RESOLVED', 'CANCELLED', 'BLOCKED_CLIENT_DECISION'].includes(state);
  const idx = LIFECYCLE.indexOf(state === 'PARTIALLY_RESOLVED' ? 'RESOLVED' : state);
  return (
    <ol className="flex flex-wrap gap-x-1 gap-y-2" aria-label={t('case.lifecycle')}>
      {LIFECYCLE.map((s, i) => {
        const done = idx >= 0 && i < idx;
        const cur = i === idx;
        return (
          <li key={s} aria-current={cur ? 'step' : undefined} className={cx('inline-flex items-center h-7 px-2 rounded-full text-meta font-semibold border whitespace-nowrap', cur ? 'bg-primary text-white border-primary' : done ? 'bg-success-soft text-success border-transparent' : 'bg-surface text-ink-3 border-border')}>
            {cur && state === 'PARTIALLY_RESOLVED' ? t('enum.case.PARTIALLY_RESOLVED') : t(`enum.case.${s}`)}
          </li>
        );
      })}
      {terminal && state !== 'PARTIALLY_RESOLVED' && <li className="ms-2"><StateChip kind="case" value={state} /></li>}
    </ol>
  );
}

/** While a case waits on a blind count, say exactly who counts where and by when (or why it stalled). */
function WaitingOnCount({ d }: { d: Detail }) {
  const { t, locale } = useI18n();
  if (d.case.state !== 'VERIFICATION_ASSIGNED') return null;
  const open = d.tasks.filter((x) => ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED', 'DEFERRED_SAFETY'].includes(x.status));
  if (!open.length) return <p className="text-dense text-ink-2">{t('case.wait.noTask')}</p>;
  return (
    <ul className="flex flex-col gap-2" aria-label={t('case.wait.title')}>
      {open.map((x) => {
        const who = x.assignedTo ? (locale === 'ar' ? x.assignedTo.nameAr : x.assignedTo.name) : t('case.system');
        const deferred = x.status === 'DEFERRED_SAFETY';
        return (
          <li key={x.id} className={cx('rounded-control border px-3 py-2 text-dense', deferred ? 'border-warning/40 bg-warning-soft' : 'border-border bg-surface-2')}>
            <p className="text-ink">
              {deferred ? t('case.wait.deferred', { who }) : t('case.wait.task', { who })} <Ltr className="font-semibold">{x.locationCode ?? '—'}</Ltr>
              {x.dueAt && !deferred && <span className="text-ink-2"> · {t('case.wait.due', { time: fmtDateTime(x.dueAt, locale)! })}</span>}
            </p>
            {deferred && <p className="text-ink-2 mt-0.5">{x.deferReason ? `${t('case.wait.reason')}: “${x.deferReason}”` : null} {t('case.wait.deferredHint')}</p>}
            {!deferred && <p className="text-ink-3 mt-0.5">{t('case.wait.hint')}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function Actions({ d, onDone }: { d: Detail; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const label = (to: string) => t(`case.act.${SPECIAL[`${d.case.state}>${to}`] ?? to}`);
  async function go(to: string, needsReason: boolean) {
    if (needsReason && reason.trim().length < 5) { setErr(t('orders.err.reason')); return; }
    setBusy(to);
    setErr(null);
    try {
      await api(`/api/v1/cases/${d.case.id}/transition`, { body: { to, version: d.case.version, reason: needsReason ? reason : reason || null } });
      toast({ tone: 'success', title: t('case.moved', { state: t(`enum.case.${to}`) }) });
      setOpen(null);
      setReason('');
      onDone();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }
  const visible = d.actions.filter((a) => a.blockedBy !== 'FORBIDDEN_ROLE' && a.blockedBy !== 'SYSTEM_ONLY');
  const forbidden = d.actions.filter((a) => a.blockedBy === 'FORBIDDEN_ROLE');
  if (!visible.length) return d.case.state === 'VERIFICATION_ASSIGNED' ? null : <p className="text-dense text-ink-3">{forbidden.length ? t('case.noActionsRole') : d.case.state === 'SOURCE_ACTION_PENDING' ? t('case.waitingSource') : t('case.noActions')}</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {visible.map((a, i) => {
          const blocked = a.blockedBy && a.blockedBy !== 'REASON_REQUIRED';
          return (
            <Button key={a.to} variant={i === 0 && !blocked ? 'primary' : 'secondary'} disabled={!!blocked} loading={busy === a.to} onClick={() => (a.requiresReason ? setOpen(open === a.to ? null : a.to) : go(a.to, false))} aria-expanded={a.requiresReason ? open === a.to : undefined}>
              {label(a.to)}
            </Button>
          );
        })}
      </div>
      {visible.filter((a) => a.blockedBy && a.blockedBy !== 'REASON_REQUIRED').map((a) => (
        <p key={a.to} className="text-dense text-ink-2"><span className="font-semibold">{label(a.to)}:</span> {t(`block.${a.blockedBy}`)}</p>
      ))}
      {open && (
        <div className="flex flex-col gap-2 rounded-control border border-border p-3">
          <Label htmlFor="tr-reason">{t('case.reasonFor', { action: label(open) })}</Label>
          <textarea id="tr-reason" rows={2} className={cx(inputCls, 'h-auto py-2')} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(null)}>{t('common.cancel')}</Button>
            <Button variant={SPECIAL[`${d.case.state}>${open}`] === 'reject' || open === 'CANCELLED' ? 'danger' : 'primary'} loading={busy === open} onClick={() => go(open, true)}>{label(open)}</Button>
          </div>
        </div>
      )}
      {err && <Notice tone="danger" title={t('case.notMoved')}>{err}</Notice>}
    </div>
  );
}

function ProposalForm({ d, onDone }: { d: Detail; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [f, setF] = useState({ source: 'WMS' as 'ERP' | 'WMS', locationCode: '', delta: '', reason: '' });
  const [fe, setFe] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const x: Record<string, string> = {};
    const n = Number(f.delta);
    if (!/^-?\d+$/.test(f.delta.trim()) || n === 0) x.delta = t('case.err.delta');
    if (f.source === 'WMS' && !f.locationCode.trim()) x.locationCode = t('orders.err.location');
    if (f.reason.trim().length < 5) x.reason = t('orders.err.reason');
    setFe(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/v1/cases/${d.case.id}/proposals`, { body: { source: f.source, locationCode: f.source === 'WMS' ? f.locationCode.trim().toUpperCase() : null, deltaQty: n, reason: f.reason, version: d.case.version } });
      toast({ tone: 'success', title: t('case.drafted') });
      setF({ ...f, delta: '', reason: '' });
      onDone();
    } catch (ex) {
      setErr(errText(t, ex));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-panel border border-border p-4" noValidate>
      <p className="text-body font-semibold">{t('case.draftTitle')}</p>
      <p className="text-dense text-ink-3">{t('case.draftHelp')}</p>
      <div className="grid grid-cols-3 gap-3">
        <div><Label htmlFor="p-src">{t('case.system')}</Label><select id="p-src" className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as 'ERP' | 'WMS' })}><option value="WMS">WMS</option><option value="ERP">ERP</option></select></div>
        <div><Label htmlFor="p-loc">{t('recon.col.location')}</Label><input id="p-loc" dir="ltr" disabled={f.source === 'ERP'} className={inputCls} value={f.source === 'ERP' ? '' : f.locationCode} onChange={(e) => setF({ ...f, locationCode: e.target.value })} aria-invalid={!!fe.locationCode} aria-describedby="p-loc-err" /><FieldError id="p-loc-err">{fe.locationCode}</FieldError></div>
        <div><Label htmlFor="p-d">{t('case.adjust')}</Label><input id="p-d" dir="ltr" inputMode="numeric" className={inputCls} value={f.delta} onChange={(e) => setF({ ...f, delta: e.target.value.replace(/[^\d-]/g, '') })} placeholder="-5" aria-invalid={!!fe.delta} aria-describedby="p-d-err" /><FieldError id="p-d-err">{fe.delta}</FieldError></div>
      </div>
      <div><Label htmlFor="p-r">{t('case.evidenceReason')}</Label><textarea id="p-r" rows={2} className={cx(inputCls, 'h-auto py-2')} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} aria-invalid={!!fe.reason} aria-describedby="p-r-err" /><FieldError id="p-r-err">{fe.reason}</FieldError></div>
      {err && <Notice tone="danger" title={t('case.notDrafted')}>{err}</Notice>}
      <div className="flex justify-end"><Button type="submit" loading={busy}>{t('case.addDraft')}</Button></div>
    </form>
  );
}

export function CaseDetailView({ data: d, role, isDemo }: { data: Detail; role: string; userId: string; isDemo: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const internal = role !== 'CLIENT_VIEWER';
  const c = d.case;
  const name = (p: Person) => (p ? (locale === 'ar' ? p.nameAr : p.name) : t('case.system'));
  const cls = c.title.split(' ')[1] ?? '';
  const canDraft = ['INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(role) && ['INVESTIGATION', 'CORRECTION_PROPOSED'].includes(c.state);
  const canSourceStep = ['INVENTORY_CONTROLLER', 'SUPERVISOR'].includes(role) && c.state === 'SOURCE_ACTION_PENDING';
  async function simulate() {
    setBusy('ack');
    try {
      await api(`/api/v1/cases/${c.id}/simulate-ack`, { body: {} });
      toast({ tone: 'success', title: t('case.ackDone') });
      router.refresh();
    } catch (x) {
      toast({ tone: 'error', title: t('case.ackFailed'), detail: errText(t, x) });
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="mx-auto max-w-[1440px]">
      <Link href="/exceptions" className="press inline-flex items-center gap-1.5 h-9 -ms-2 px-2 mb-2 rounded-control text-dense font-semibold text-ink-3 hover:text-ink hover:bg-surface-2"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t('cases.title')}</Link>
      <PageHeader
        title={<span className="inline-flex flex-wrap items-center gap-3"><Ltr>{c.caseNo}</Ltr><StateChip kind="case" value={c.state} /></span>}
        scope={<>{t(`enum.class.${cls}`)} · <Ltr>{d.sku?.code}</Ltr> {locale === 'ar' ? d.sku?.nameAr : d.sku?.name} · {t('case.opened', { time: fmtDateTime(c.openedAt, locale)! })}</>}
      />
      <div className="mb-5"><Lifecycle state={c.state} /></div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)] items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {internal && (
            <Panel title={t('case.nextStep')} bodyClass="p-5 flex flex-col gap-4">
              <WaitingOnCount d={d} />
              <Actions d={d} onDone={() => router.refresh()} />
              {canDraft && <ProposalForm d={d} onDone={() => router.refresh()} />}
              {canSourceStep && (
                <div className="flex flex-col gap-3 rounded-panel border border-border p-4">
                  <p className="text-body font-semibold">{t('case.sourceTitle')}</p>
                  <p className="text-dense text-ink-3">{t('case.sourceBody')}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={async () => { setBusy('exp'); await downloadInstructions(t, toast); setBusy(null); router.refresh(); }} loading={busy === 'exp'}><Download className="size-4" aria-hidden />{t('cases.export')}</Button>
                    {isDemo && <Button variant="primary" onClick={simulate} loading={busy === 'ack'}><FlaskConical className="size-4" aria-hidden />{t('case.simulateAck')}</Button>}
                  </div>
                  {isDemo && <p className="text-meta text-ink-3">{t('case.simulateNote')}</p>}
                </div>
              )}
            </Panel>
          )}
          {d.reconRow && internal && (
            <Panel title={t('case.records')} bodyClass="p-5 flex flex-col gap-4">
              {d.latestRunCutoff && <p className="text-dense text-ink-3 -mt-1">{t('case.recordsAsOf', { time: fmtDateTime(d.latestRunCutoff, locale)! })}</p>}
              <ThreeTruths erp={d.reconRow.erpQty} wms={d.reconRow.wmsQty} shelf={d.reconRow.physicalQty} shelfState={d.reconRow.physicalState === 'STALE' ? 'STALE' : d.reconRow.physicalState === 'PARTIAL' ? 'PARTIAL' : d.reconRow.physicalState === 'NONE' ? 'NOT_COUNTED' : null} />
              {d.openingRow && (d.openingRow.erpQty !== d.reconRow.erpQty || d.openingRow.wmsQty !== d.reconRow.wmsQty) && (
                <p className="text-dense text-ink-2">{t('case.atOpening', { erp: d.openingRow.erpQty ?? '—', wms: d.openingRow.wmsQty ?? '—', shelf: d.openingRow.physicalQty ?? '—' })}</p>
              )}
              <ul className="flex flex-col gap-1 text-dense text-ink-2 list-disc ps-5">{d.reconRow.reasons.map((r, i) => <li key={i}>{t(`reason.${r.code}`, r.params)}</li>)}</ul>
              {d.sku?.unitCostHalalas != null && d.reconRow.erpWmsDelta ? <p className="text-meta text-ink-3">{t('recon.gapValue', { value: fmtSar(d.sku.unitCostHalalas * Math.abs(d.reconRow.erpWmsDelta), locale)! })}</p> : null}
            </Panel>
          )}
          {d.hypotheses.length > 0 && (
            <Panel title={t('case.causes')} bodyClass="p-0">
              <p className="px-5 pt-4 text-dense text-ink-3">{t('case.causesNote')}</p>
              <ul className="divide-y divide-border">
                {d.hypotheses.map((h) => (
                  <li key={h.id} className="px-5 py-4 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-body font-semibold">{t(`cause.${h.code}`)}</span>
                      <Chip tone={h.status === 'CONFIRMED' ? 'success' : h.status === 'REJECTED' ? 'neutral' : 'warning'}>{t(`enum.hyp.${h.status}`)}</Chip>
                      <span className="ms-auto flex items-center gap-2 text-meta text-ink-3">{t('case.strength')}
                        <span className="relative w-24 h-2 rounded-full bg-surface-2 overflow-hidden" aria-hidden><span className="absolute inset-y-0 start-0 bg-primary rounded-full" style={{ width: `${h.score}%` }} /></span>
                        <span className="num font-semibold text-ink-2">{h.score}</span>
                      </span>
                    </div>
                    {h.missingInfo.length > 0 && <p className="text-dense text-ink-2"><span className="text-ink-3">{t('case.toConfirm')}</span> {h.missingInfo.map((m) => t(`missing.${m}`)).join(' · ')}</p>}
                    {(h.evidence.eventIds?.length ?? 0) > 0 && <p className="text-meta text-ink-3">{t('case.evidenceEvents', { n: h.evidence.eventIds!.length })}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {d.events.length > 0 && (
            <Panel title={t('case.events')} bodyClass="p-0">
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full text-dense">
                  <thead className="bg-surface-2 text-ink-3"><tr><th className="h-8 px-4 text-start font-semibold">{t('case.col.when')}</th><th className="px-3 text-start font-semibold">{t('case.system')}</th><th className="px-3 text-start font-semibold">{t('case.col.type')}</th><th className="px-3 text-start font-semibold">{t('case.col.ref')}</th><th className="px-3 text-start font-semibold">{t('recon.col.location')}</th><th className="px-4 text-end font-semibold">{t('orders.qty')}</th></tr></thead>
                  <tbody>{d.events.map((e) => (
                    <tr key={e.id} className="border-t border-border"><td className="h-9 px-4 text-ink-2 whitespace-nowrap">{fmtDateTime(e.effectiveAt, locale)}</td><td className="px-3">{e.source}</td><td className="px-3">{t(`event.${e.type}`)}</td><td className="px-3"><Ltr className="text-ink-2">{e.businessRef ?? e.sourceEventId}</Ltr></td><td className="px-3"><Ltr>{e.locationCode ?? '—'}</Ltr></td><td className="px-4 text-end num font-semibold">{fmtSigned(e.quantity, locale)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </Panel>
          )}
          {d.proposals.length > 0 && (
            <Panel title={t('case.proposals')} bodyClass="p-0">
              <ul className="divide-y divide-border">
                {d.proposals.map((p) => (
                  <li key={p.id} className="px-5 py-3 flex flex-col gap-1 text-dense">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold">{p.source}</span>
                      {p.locationCode && <Ltr className="font-semibold">{p.locationCode}</Ltr>}
                      <Delta value={p.deltaQty} />
                      <Chip tone={p.status === 'ACKNOWLEDGED' ? 'success' : p.status === 'REJECTED' ? 'neutral' : p.status === 'PROPOSED' ? 'warning' : 'accent'}>{t(`enum.proposal.${p.status}`)}</Chip>
                      {p.ackMode === 'SIMULATED_ADAPTER' && <Chip tone="accent">{t('common.simulated')}</Chip>}
                    </div>
                    <p className="text-ink-2">{p.reason}</p>
                    <p className="text-meta text-ink-3">{t('case.proposedBy', { name: name(p.proposedBy) })}{p.approvedBy && ` · ${t(p.status === 'REJECTED' ? 'case.rejectedBy' : 'case.approvedBy', { name: name(p.approvedBy) })}`}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="flex flex-col gap-5 min-w-0">
          {d.counts.length > 0 && (
            <Panel title={t('case.counts')} bodyClass="p-0">
              <ul className="divide-y divide-border">
                {d.counts.map((k) => (
                  <li key={k.id} className="px-4 py-2.5 flex flex-wrap items-baseline gap-x-3 text-dense">
                    <Ltr className="font-semibold">{k.locationCode}</Ltr>
                    <span>{t('case.counted', { n: fmtInt(k.observedQty, locale)! })}</span>
                    {k.systemQtyAtCount !== null && <span className="text-ink-3">{t('case.recordedThen', { n: fmtInt(k.systemQtyAtCount, locale)! })}</span>}
                    <span className="ms-auto text-meta text-ink-3">{k.countedBy ? name(k.countedBy) : t('case.importedCount')} · {fmtDateTime(k.countedAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title={t('case.timeline')} bodyClass="p-0">
            <ol className="flex flex-col">
              {[...d.timeline].reverse().map((a) => (
                <li key={a.id} className="px-4 py-3 border-b border-border last:border-0 text-dense">
                  <p className="font-semibold text-ink">{a.toState ? t('case.toState', { state: t(`enum.case.${a.toState}`) }) : t(`case.kind.${a.kind}`)}</p>
                  {a.note && <p className="text-ink-2">{a.note}</p>}
                  <p className="text-meta text-ink-3">{name(a.actor)} · {fmtDateTime(a.createdAt, locale)}</p>
                </li>
              ))}
            </ol>
          </Panel>
          {d.reports.length > 0 && (
            <Panel title={t('tower.fieldTitle')} bodyClass="p-0">
              <ul className="divide-y divide-border">{d.reports.map((r) => <li key={r.id} className="px-4 py-2.5 flex items-center gap-2 text-dense"><Chip tone={r.kind === 'DAMAGE' ? 'danger' : 'info'}>{t(`enum.reportKind.${r.kind}`)}</Chip><Ltr>{r.locationCode}</Ltr><span>{t('field.units', { n: r.quantity })}</span><span className="ms-auto"><StateChip kind="report" value={r.status} /></span></li>)}</ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
