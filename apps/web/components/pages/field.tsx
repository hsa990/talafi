'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ChevronRight, Minus, Plus, ShieldAlert, PackageX } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, FieldError, inputCls, Label, Ltr, Notice, Panel } from '@/components/ui/primitives';
import { StateChip } from '@/components/ui/data';
import { useToast } from '@/components/ui/toast';
import { api, errText, newKey } from '@/lib/client-api';
import { fmtDateTime, fmtTime } from '@/lib/format';
import type { FieldReportRow } from '@/lib/server/services/field';

interface Task {
  id: string; version: number; kind: string; status: string; durationMins: number; scheduledStartMin: number | null; dueAt: string | null; deferReason: string | null;
  sku: { code: string; name: string; nameAr: string; uom: string };
  location: { code: string; zone: string; level: number; safetyClass: string; accessFromMin: number | null; accessToMin: number | null };
  safetyChecks: string[];
}
const OPEN = ['ASSIGNED', 'IN_PROGRESS', 'RECOUNT_REQUESTED'];

function TaskView({ task, onBack }: { task: Task; onBack: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [checks, setChecks] = useState<string[]>([]);
  const [qty, setQty] = useState('');
  const [key] = useState(newKey);
  const [version, setVersion] = useState(task.version);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [qtyErr, setQtyErr] = useState<string | null>(null);
  const [deferring, setDeferring] = useState(false);
  const [deferReason, setDeferReason] = useState('');
  const [done, setDone] = useState(false);
  const allChecked = task.safetyChecks.every((c) => checks.includes(c));
  const n = qty === '' ? null : Number(qty);

  async function submit() {
    if (n === null || !Number.isInteger(n) || n < 0) { setQtyErr(t('field.err.qty')); return; }
    setQtyErr(null);
    setBusy('submit');
    setErr(null);
    try {
      let v = version;
      if (task.status !== 'IN_PROGRESS') {
        const s = await api<{ version: number }>(`/api/v1/field/tasks/${task.id}/start`, { body: { version: v } }).catch((x) => { if ((x as { code?: string }).code === 'INVALID_STATE') return { version: v }; throw x; });
        v = s.version;
        setVersion(v);
      }
      await api(`/api/v1/field/tasks/${task.id}/count`, { body: { observedQty: n, uom: task.sku.uom, idempotencyKey: key, checks, version: v } });
      setDone(true);
      router.refresh();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }
  async function defer() {
    if (deferReason.trim().length < 3) return;
    setBusy('defer');
    try {
      await api(`/api/v1/field/tasks/${task.id}/defer`, { body: { reason: deferReason } });
      toast({ tone: 'success', title: t('field.deferred') });
      router.refresh();
      onBack();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center text-center gap-4 py-10" role="status">
        <span className="grid place-items-center size-14 rounded-full bg-success-soft text-success"><Check className="size-7" aria-hidden /></span>
        <h2 className="text-panel font-semibold">{t('field.doneTitle')}</h2>
        <p className="text-body text-ink-2 max-w-sm">{t('field.doneBody', { qty: n ?? 0, uom: t(`uom.${task.sku.uom}`), loc: task.location.code })}</p>
        <Button variant="primary" size="lg" className="w-full max-w-sm" onClick={onBack}>{t('field.next')}</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <button onClick={onBack} className="press self-start inline-flex items-center gap-2 h-11 -ms-2 px-2 rounded-control text-body font-semibold text-ink-2 hover:bg-surface-2">
        <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden />{t('field.back')}
      </button>
      <header>
        <p className="text-dense text-ink-3">{t('field.goTo')}</p>
        <h2 className="text-[2.5rem] leading-none font-bold tracking-tight"><Ltr>{task.location.code}</Ltr></h2>
        <p className="mt-3 text-section font-semibold"><Ltr>{task.sku.code}</Ltr></p>
        <p className="text-body text-ink-2">{locale === 'ar' ? task.sku.nameAr : task.sku.name}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip tone={task.location.safetyClass === 'FLOOR' ? 'neutral' : 'warning'}>{t(`field.safety.${task.location.safetyClass}`)}</Chip>
          {task.status === 'RECOUNT_REQUESTED' && <Chip tone="accent">{t('enum.task.RECOUNT_REQUESTED')}</Chip>}
        </div>
      </header>
      <Notice tone="info" title={t('field.blindTitle')}>{t('field.blindBody')}</Notice>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-section font-semibold mb-2">{t('field.checksTitle')}</legend>
        {task.safetyChecks.map((c) => (
          <label key={c} className={cx('flex items-center gap-3 min-h-12 px-3 rounded-control border cursor-pointer', checks.includes(c) ? 'border-primary bg-accent-soft/40' : 'border-border')}>
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={checks.includes(c)} onChange={(e) => setChecks(e.target.checked ? [...checks, c] : checks.filter((x) => x !== c))} />
            <span className="text-body">{t(`field.check.${c}`)}</span>
          </label>
        ))}
      </fieldset>

      <div className={cx('flex flex-col gap-2', !allChecked && 'opacity-50')} aria-disabled={!allChecked}>
        <Label htmlFor="qty">{t('field.countLabel', { uom: t(`uom.${task.sku.uom}`) })}</Label>
        <div className="flex items-stretch gap-2">
          <button type="button" disabled={!allChecked} aria-label={t('field.minus')} onClick={() => setQty(String(Math.max(0, (n ?? 0) - 1)))} className="press grid place-items-center w-14 rounded-control border border-border-strong bg-surface disabled:cursor-not-allowed"><Minus className="size-5" aria-hidden /></button>
          <input id="qty" disabled={!allChecked} inputMode="numeric" pattern="[0-9]*" autoComplete="off" className={cx(inputCls, 'h-14 text-center text-[1.75rem] font-bold num')} value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-invalid={!!qtyErr} aria-describedby="qty-err" />
          <button type="button" disabled={!allChecked} aria-label={t('field.plus')} onClick={() => setQty(String((n ?? 0) + 1))} className="press grid place-items-center w-14 rounded-control border border-border-strong bg-surface disabled:cursor-not-allowed"><Plus className="size-5" aria-hidden /></button>
        </div>
        <FieldError id="qty-err">{qtyErr}</FieldError>
        {!allChecked && <p className="text-dense text-ink-3">{t('field.checksFirst')}</p>}
      </div>
      {err && <Notice tone="danger" title={t('field.notSent')}>{err}</Notice>}
      <Button variant="primary" size="lg" className="w-full" disabled={!allChecked || qty === ''} loading={busy === 'submit'} onClick={submit}>{t('field.submit')}</Button>

      <div className="border-t border-border pt-4">
        {deferring ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="defer">{t('field.deferWhy')}</Label>
            <textarea id="defer" rows={2} className={cx(inputCls, 'h-auto py-2')} value={deferReason} onChange={(e) => setDeferReason(e.target.value)} />
            <Button variant="danger" size="lg" className="w-full" onClick={defer} loading={busy === 'defer'} disabled={deferReason.trim().length < 3}>{t('field.deferConfirm')}</Button>
          </div>
        ) : (
          <Button variant="ghost" size="lg" className="w-full" onClick={() => setDeferring(true)}><ShieldAlert className="size-5" aria-hidden />{t('field.unsafe')}</Button>
        )}
      </div>
    </div>
  );
}

function ReportForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({ kind: 'DAMAGE' as 'DAMAGE' | 'RETURN', skuCode: '', locationCode: '', quantity: '', reason: '', safeToHandle: true });
  const [key, setKey] = useState(newKey);
  const [busy, setBusy] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!f.skuCode.trim()) x.skuCode = t('field.err.required');
    if (!f.locationCode.trim()) x.locationCode = t('field.err.required');
    if (!/^\d+$/.test(f.quantity) || Number(f.quantity) < 1) x.quantity = t('field.err.qtyPositive');
    if (f.reason.trim().length < 3) x.reason = t('field.err.required');
    setFe(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ status: string }>('/api/v1/field/reports', { body: { ...f, quantity: Number(f.quantity), idempotencyKey: key } });
      toast({ tone: 'success', title: t('field.reported', { status: t(`enum.report.${r.status}`) }) });
      setKey(newKey());
      router.refresh();
      onDone();
    } catch (ex) {
      const fields = (ex as { fieldErrors?: Record<string, string> }).fieldErrors;
      if (fields) setFe(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, t(`importError.${v}`)])));
      setErr(errText(t, ex));
    } finally {
      setBusy(false);
    }
  }
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v });
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <fieldset>
        <legend className="text-dense font-semibold mb-2">{t('field.reportKind')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['DAMAGE', 'RETURN'] as const).map((k) => (
            <label key={k} className={cx('flex items-center gap-2 min-h-12 px-3 rounded-control border cursor-pointer', f.kind === k ? 'border-primary bg-accent-soft/40' : 'border-border')}>
              <input type="radio" name="kind" checked={f.kind === k} onChange={() => set('kind', k)} className="size-4 accent-[var(--color-primary)]" />
              <span className="text-body font-medium">{t(`enum.reportKind.${k}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="r-loc">{t('recon.col.location')}</Label><input id="r-loc" dir="ltr" className={inputCls} value={f.locationCode} onChange={(e) => set('locationCode', e.target.value)} placeholder="M-05-01" aria-invalid={!!fe.locationCode} aria-describedby="r-loc-err" /><FieldError id="r-loc-err">{fe.locationCode}</FieldError></div>
        <div><Label htmlFor="r-sku">SKU</Label><input id="r-sku" dir="ltr" className={inputCls} value={f.skuCode} onChange={(e) => set('skuCode', e.target.value)} placeholder="SKU-70015" aria-invalid={!!fe.skuCode} aria-describedby="r-sku-err" /><FieldError id="r-sku-err">{fe.skuCode}</FieldError></div>
      </div>
      <div><Label htmlFor="r-qty">{t('orders.qty')}</Label><input id="r-qty" inputMode="numeric" className={inputCls} value={f.quantity} onChange={(e) => set('quantity', e.target.value.replace(/\D/g, ''))} aria-invalid={!!fe.quantity} aria-describedby="r-qty-err" /><FieldError id="r-qty-err">{fe.quantity}</FieldError></div>
      <div><Label htmlFor="r-why">{t('field.whatHappened')}</Label><textarea id="r-why" rows={2} className={cx(inputCls, 'h-auto py-2')} value={f.reason} onChange={(e) => set('reason', e.target.value)} aria-invalid={!!fe.reason} aria-describedby="r-why-err" /><FieldError id="r-why-err">{fe.reason}</FieldError></div>
      <label className="flex items-center gap-3 min-h-12"><input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={f.safeToHandle} onChange={(e) => set('safeToHandle', e.target.checked)} /><span className="text-body">{t('field.safeToHandle')}</span></label>
      {err && <Notice tone="danger" title={t('field.notSent')}>{err}</Notice>}
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{t('field.sendReport')}</Button>
      <p className="text-meta text-ink-3">{t('field.reportNote')}</p>
    </form>
  );
}

export function Dispositions({ reports, canDecide = true }: { reports: FieldReportRow[]; canDecide?: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  async function decide(id: string, decision: string) {
    setBusy(id + decision);
    try {
      await api(`/api/v1/field/reports/${id}/decide`, { body: { decision, note: note[id] ?? '' } });
      toast({ tone: 'success', title: t('field.decided', { status: t(`enum.report.${decision}`) }) });
      router.refresh();
    } catch (x) {
      setErr({ ...err, [id]: errText(t, x) });
    } finally {
      setBusy(null);
    }
  }
  const open = reports.filter((r) => r.status === 'PENDING_INSPECTION' || r.status === 'QUARANTINED');
  return (
    <Panel title={t('field.reportsTitle', { n: open.length })} bodyClass="p-0">
      {open.length === 0 ? <EmptyState title={t('field.noReports')}>{t('field.noReportsBody')}</EmptyState> : (
        <ul className="divide-y divide-border">
          {open.map((r) => (
            <li key={r.id} className="p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={r.kind === 'DAMAGE' ? 'danger' : 'info'}>{t(`enum.reportKind.${r.kind}`)}</Chip>
                <StateChip kind="report" value={r.status} />
                <span className="text-dense"><Ltr className="font-semibold">{r.locationCode}</Ltr> · <Ltr>{r.sku?.code}</Ltr> · {t('field.units', { n: r.quantity })}</span>
                <span className="ms-auto text-meta text-ink-3">{r.reportedBy ? (locale === 'ar' ? r.reportedBy.nameAr : r.reportedBy.name) : ''} · {fmtDateTime(r.createdAt, locale)}</span>
              </div>
              <p className="text-body text-ink-2">{r.reason}{!r.safeToHandle && <span className="ms-2 font-semibold text-danger">{t('field.notSafe')}</span>}</p>
              {r.mine ? <p className="text-dense text-ink-3">{t('field.ownReport')}</p> : !canDecide ? <p className="text-dense text-ink-3">{t('returns.supervisorDecides')}</p> : (
                <>
                  <div><Label htmlFor={`n-${r.id}`}>{t('field.inspectionNote')}</Label><input id={`n-${r.id}`} className={inputCls} value={note[r.id] ?? ''} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} /></div>
                  <div className="flex flex-wrap gap-2">
                    {r.allowed.map((d) => <Button key={d} variant={d === 'RELEASED_SELLABLE' ? 'secondary' : 'secondary'} onClick={() => decide(r.id, d)} loading={busy === r.id + d}>{t(`field.dispose.${d}`)}</Button>)}
                  </div>
                  {err[r.id] && <Notice tone="danger" title={t('field.notSent')}>{err[r.id]}</Notice>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function FieldPage({ tasks, reports, role }: { tasks: Task[]; reports: FieldReportRow[] | null; role: string; shiftStart: string }) {
  const { t, locale } = useI18n();
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<'tasks' | 'report'>('tasks');
  useEffect(() => { window.scrollTo({ top: 0 }); }, [sel, tab]);
  const task = tasks.find((x) => x.id === sel);
  const open = tasks.filter((x) => OPEN.includes(x.status));
  const closed = tasks.filter((x) => !OPEN.includes(x.status));
  return (
    <div className={cx('mx-auto', role === 'SUPERVISOR' ? 'max-w-[1100px] grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start' : 'max-w-xl')}>
      <div>
        {task ? <TaskView key={task.id} task={task} onBack={() => setSel(null)} /> : (
          <>
            <h1 className="text-page font-semibold tracking-tight">{t('field.title')}</h1>
            <p className="mt-1 text-body text-ink-3">{t('field.sub', { n: open.length })}</p>
            <div role="tablist" className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-control bg-surface-2">
              {(['tasks', 'report'] as const).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('h-11 rounded-[6px] text-body font-semibold', tab === k ? 'bg-surface shadow-sm text-ink' : 'text-ink-3')}>
                  {k === 'tasks' ? t('field.tabTasks') : <span className="inline-flex items-center gap-1.5"><PackageX className="size-4" aria-hidden />{t('field.tabReport')}</span>}
                </button>
              ))}
            </div>
            <div className="mt-5">
              {tab === 'report' ? <ReportForm onDone={() => setTab('tasks')} /> : open.length === 0 && closed.length === 0 ? (
                <EmptyState title={t('field.emptyTitle')}>{t('field.emptyBody')}</EmptyState>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-panel border border-border bg-surface">
                  {[...open, ...closed].map((x) => {
                    const actionable = OPEN.includes(x.status);
                    return (
                      <li key={x.id}>
                        <button disabled={!actionable} onClick={() => setSel(x.id)} className="press w-full flex items-center gap-4 min-h-[72px] px-4 py-3 text-start disabled:cursor-default enabled:hover:bg-surface-2">
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-2"><Ltr className="text-section font-bold whitespace-nowrap shrink-0">{x.location.code}</Ltr><span className="text-dense text-ink-3 truncate"><Ltr>{x.sku.code}</Ltr> · {locale === 'ar' ? x.sku.nameAr : x.sku.name}</span></span>
                            <span className="mt-1 flex flex-wrap items-center gap-2 text-meta text-ink-3">
                              <StateChip kind="task" value={x.status} />
                              {x.location.safetyClass !== 'FLOOR' && <Chip tone="warning">{t(`field.safety.${x.location.safetyClass}`)}</Chip>}
                              {x.dueAt && <span>{t('field.due', { time: fmtTime(x.dueAt, locale)! })}</span>}
                            </span>
                          </span>
                          {actionable && <ChevronRight className="size-5 text-ink-3 rtl:rotate-180" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
      {reports && <Dispositions reports={reports} />}
    </div>
  );
}
