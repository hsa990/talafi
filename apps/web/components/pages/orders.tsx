'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, FieldError, inputCls, Label, Ltr, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { Qty, StateChip, ThreeTruths } from '@/components/ui/data';
import { Drawer } from '@/components/ui/drawer';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime, fmtInt, fmtTime } from '@/lib/format';
import type { OrdersView } from '@/lib/server/services/orders';

type Row = OrdersView['rows'][number];
const RISK = ['CONFIRMED_SHORT', 'PICK_LOCATION_SHORT', 'POSSIBLE_EXPOSURE', 'UNKNOWN'];
const DECISIONS = ['SHIP_PARTIAL', 'HOLD', 'REALLOCATE', 'CLIENT_DECISION_REQUIRED', 'CANCEL_REQUESTED'] as const;

function LineDrawer({ row, onClose, canDecide, internal }: { row: Row | null; onClose: () => void; canDecide: boolean; internal: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [decision, setDecision] = useState<(typeof DECISIONS)[number]>('HOLD');
  const [reason, setReason] = useState('');
  const [loc, setLoc] = useState('');
  const [qty, setQty] = useState('');
  const [shipped, setShipped] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState<string | null>(null);

  async function decide() {
    if (!row) return;
    const fe: Record<string, string> = {};
    if (reason.trim().length < 5) fe.reason = t('orders.err.reason');
    if (decision === 'REALLOCATE' && !loc.trim()) fe.locationCode = t('orders.err.location');
    setErrs(fe);
    if (Object.keys(fe).length) return;
    setBusy('decide');
    setFormErr(null);
    try {
      await api(`/api/v1/orders/lines/${row.lineId}/decision`, { body: { decision, reason, ...(decision === 'REALLOCATE' ? { locationCode: loc.trim().toUpperCase(), qty: qty ? Number(qty) : undefined } : {}) } });
      toast({ tone: 'success', title: t('orders.decided', { decision: t(`enum.decision.${decision}`) }) });
      setReason('');
      router.refresh();
      onClose();
    } catch (x) {
      setFormErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }
  async function dispatch() {
    if (!row) return;
    const n = Number(shipped);
    if (shipped === '' || !Number.isInteger(n) || n < 0 || n > row.qty) { setErrs({ shipped: t('orders.err.shipped', { max: row.qty }) }); return; }
    setBusy('dispatch');
    try {
      await api(`/api/v1/orders/lines/${row.lineId}/dispatch`, { body: { shippedQty: n } });
      toast({ tone: 'success', title: t('orders.dispatched') });
      router.refresh();
      onClose();
    } catch (x) {
      setFormErr(errText(t, x));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Drawer open={!!row} onOpenChange={(v) => { if (!v) { onClose(); setErrs({}); setFormErr(null); } }} title={row ? <span><Ltr>{row.orderNo}</Ltr> · {t('common.lineN', { n: row.lineNo })}</span> : ''} description={row ? t('orders.drawerSub', { sku: row.skuCode, qty: row.qty, time: fmtTime(row.pickStartAt, locale)! }) : undefined}>
      {row && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <StateChip kind="line" value={row.state} />
            {row.shortQty > 0 && <Chip tone={row.state === 'CONFIRMED_SHORT' ? 'danger' : 'warning'}>{t('orders.shortBy', { n: row.shortQty })}</Chip>}
            <span className="text-dense text-ink-3">{t('orders.cumulative', { n: row.cumulativeDemand })}</span>
          </div>
          {internal && <ThreeTruths erp={row.erp} wms={row.wms} shelf={row.shelf} shelfState={row.physicalState === 'STALE' ? 'STALE' : row.physicalState === 'PARTIAL' ? 'PARTIAL' : row.physicalState === 'NONE' || row.physicalState === null ? 'NOT_COUNTED' : null} />}
          <section>
            <h3 className="text-section font-semibold">{t('orders.why')}</h3>
            <ul className="mt-2 flex flex-col gap-1.5 text-body text-ink-2 list-disc ps-5">
              {row.reasons.map((r) => <li key={r}>{t(`reason.${r}`)}</li>)}
            </ul>
          </section>
          {internal && row.allocations.length > 0 && (
            <section>
              <h3 className="text-section font-semibold">{t('orders.allocations')}</h3>
              <ul className="mt-2 flex flex-col gap-1 text-dense">
                {row.allocations.map((a) => <li key={a.id} className="flex justify-between gap-4 border-b border-border py-1.5"><Ltr className="font-semibold">{a.locationCode}</Ltr><span className="num">{fmtInt(a.qty, locale)} · <span className="text-ink-3">{a.status}</span></span></li>)}
              </ul>
            </section>
          )}
          {row.decisions.length > 0 && (
            <section>
              <h3 className="text-section font-semibold">{t('orders.history')}</h3>
              <ol className="mt-2 flex flex-col gap-2 text-dense">
                {row.decisions.map((d) => (
                  <li key={d.id} className="rounded-control border border-border p-3">
                    <p className="font-semibold">{t(`enum.decision.${d.decision}`)}</p>
                    <p className="text-ink-2">{d.reason}</p>
                    <p className="mt-1 text-meta text-ink-3">{d.by ? (locale === 'ar' ? d.by.nameAr : d.by.name) : '—'} · {fmtDateTime(d.at, locale)}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {canDecide && (
            <section className="flex flex-col gap-3 rounded-panel border border-border p-4">
              <h3 className="text-section font-semibold">{t('orders.decideTitle')}</h3>
              <p className="text-dense text-ink-3">{t('orders.decideHelp')}</p>
              <div>
                <Label htmlFor="dec">{t('orders.decision')}</Label>
                <select id="dec" className={inputCls} value={decision} onChange={(e) => setDecision(e.target.value as typeof decision)}>
                  {DECISIONS.map((d) => <option key={d} value={d}>{t(`enum.decision.${d}`)}</option>)}
                </select>
                <p className="mt-1 text-meta text-ink-3">{t(`orders.decisionHelp.${decision}`)}</p>
              </div>
              {decision === 'REALLOCATE' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="loc">{t('orders.targetLocation')}</Label>
                    <input id="loc" dir="ltr" className={inputCls} value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="M-05-02" aria-invalid={!!errs.locationCode} aria-describedby="loc-err" />
                    <FieldError id="loc-err">{errs.locationCode}</FieldError>
                  </div>
                  <div>
                    <Label htmlFor="rq">{t('orders.qty')}</Label>
                    <input id="rq" inputMode="numeric" className={inputCls} value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} placeholder={String(row.qty)} />
                  </div>
                </div>
              )}
              <div>
                <Label htmlFor="rsn">{t('orders.reason')}</Label>
                <textarea id="rsn" rows={2} className={cx(inputCls, 'h-auto py-2')} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!errs.reason} aria-describedby="rsn-err" />
                <FieldError id="rsn-err">{errs.reason}</FieldError>
              </div>
              {formErr && <Notice tone="danger" title={t('orders.notSaved')}>{formErr}</Notice>}
              <div className="flex justify-end"><Button variant="primary" onClick={decide} loading={busy === 'decide'}>{t('orders.record')}</Button></div>
            </section>
          )}
          {canDecide && (
            <section className="flex flex-col gap-3 rounded-panel border border-border p-4">
              <h3 className="text-section font-semibold">{t('orders.dispatchTitle')}</h3>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <Label htmlFor="shp">{t('orders.shipped', { qty: row.qty })}</Label>
                  <input id="shp" inputMode="numeric" className={inputCls} value={shipped} onChange={(e) => setShipped(e.target.value.replace(/\D/g, ''))} aria-invalid={!!errs.shipped} aria-describedby="shp-err" />
                </div>
                <Button onClick={dispatch} loading={busy === 'dispatch'}>{t('orders.recordDispatch')}</Button>
              </div>
              <FieldError id="shp-err">{errs.shipped}</FieldError>
              <p className="text-meta text-ink-3">{t('orders.dispatchHelp')}</p>
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}

export function OrdersViewUi({ data, role, initialLine, initialFilter }: { data: OrdersView; role: string; initialLine: string | null; initialFilter: string; now: string }) {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState(initialFilter === 'all' ? 'all' : 'risk');
  const [selId, setSelId] = useState<string | null>(initialLine);
  const internal = role !== 'CLIENT_VIEWER';
  const canDecide = role === 'SUPERVISOR' || role === 'OPS_MANAGER';
  const rows = useMemo(() => (filter === 'risk' ? data.rows.filter((r) => RISK.includes(r.state)) : data.rows), [data.rows, filter]);
  const sel = data.rows.find((r) => r.lineId === selId) ?? null;
  const s = data.summary;
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader title={t('orders.title')} scope={t('orders.scope', { lines: s.lines, risk: s.atRiskLines })} />
      {!data.available ? (
        <Panel><EmptyState title={t('orders.unavailableTitle')}>{t('orders.unavailableBody')}</EmptyState></Panel>
      ) : (
        <Panel bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-border">
            <div role="tablist" className="flex gap-1.5" aria-label={t('recon.filterAria')}>
              {[['risk', t('orders.filter.risk'), s.atRiskLines], ['all', t('orders.filter.all'), s.lines]].map(([k, l, n]) => (
                <button key={k as string} role="tab" aria-selected={filter === k} onClick={() => setFilter(k as string)} className={cx('press inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-dense font-medium', filter === k ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-2 border-border hover:border-border-strong')}>
                  {l}<span className={cx('num font-semibold', filter === k ? 'text-white/80' : 'text-ink-3')}>{n}</span>
                </button>
              ))}
            </div>
            <p className="ms-auto text-dense text-ink-3">{t('orders.orderNote')}</p>
          </div>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-dense">
              <thead className="bg-surface-2 text-ink-3">
                <tr>
                  <th className="h-9 px-4 text-start font-semibold">{t('orders.col.pick')}</th>
                  <th className="px-3 text-start font-semibold">{t('tower.col.order')}</th>
                  <th className="px-3 text-start font-semibold">{t('tower.col.sku')}</th>
                  <th className="px-3 text-end font-semibold">{t('tower.col.qty')}</th>
                  <th className="px-3 text-end font-semibold">{t('orders.col.cumulative')}</th>
                  <th className="px-3 text-start font-semibold">{t('tower.col.state')}</th>
                  {internal && <th className="px-3 text-end font-semibold">ERP</th>}
                  {internal && <th className="px-3 text-end font-semibold">WMS</th>}
                  {internal && <th className="px-3 text-end font-semibold">{t('truths.shelf')}</th>}
                  <th className="px-4 text-start font-semibold">{t('orders.col.decision')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.lineId} onClick={() => setSelId(r.lineId)} className={cx('border-t border-border cursor-pointer hover:bg-surface-2', r.state === 'CONFIRMED_SHORT' && 'bg-danger-soft/40')}>
                    <td className="h-11 px-4 num text-ink-2">{fmtTime(r.pickStartAt, locale)}</td>
                    <td className="px-3 whitespace-nowrap"><button className="font-semibold hover:underline" onClick={(e) => { e.stopPropagation(); setSelId(r.lineId); }}><Ltr>{r.orderNo}</Ltr></button><span className="text-ink-3"> · {t('common.lineN', { n: r.lineNo })}</span></td>
                    <td className="px-3"><Ltr className="font-medium">{r.skuCode}</Ltr><span className="block text-meta text-ink-3 truncate max-w-[200px]">{locale === 'ar' ? r.skuNameAr : r.skuName}</span></td>
                    <td className="px-3 text-end num">{fmtInt(r.qty, locale)}{r.shortQty > 0 && <span className={cx('block text-meta font-semibold', r.state === 'CONFIRMED_SHORT' ? 'text-danger' : 'text-warning')}>{t('orders.shortN', { n: r.shortQty })}</span>}</td>
                    <td className="px-3 text-end num text-ink-3">{fmtInt(r.cumulativeDemand, locale)}</td>
                    <td className="px-3"><StateChip kind="line" value={r.state} /></td>
                    {internal && <td className="px-3 text-end"><Qty value={r.erp} /></td>}
                    {internal && <td className="px-3 text-end"><Qty value={r.wms} /></td>}
                    {internal && <td className="px-3 text-end"><Qty value={r.shelf} unknownLabel="—" /></td>}
                    <td className="px-4 text-ink-2">{r.decisions[0] ? t(`enum.decision.${r.decisions[0].decision}`) : <span className="text-ink-3">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <EmptyState title={t('orders.noneTitle')}>{t('orders.noneBody')}</EmptyState>}
          </div>
        </Panel>
      )}
      <LineDrawer row={sel} onClose={() => setSelId(null)} canDecide={canDecide} internal={internal} />
    </div>
  );
}
