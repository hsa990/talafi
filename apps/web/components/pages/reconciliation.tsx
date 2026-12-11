'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, FileUp, Play, Printer, Search, FileSpreadsheet } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, inputCls, Label, Ltr, Notice, PageHeader, Panel, Status } from '@/components/ui/primitives';
import { CLASS_TONE, Delta, Qty, StateChip, ThreeTruths } from '@/components/ui/data';
import { Drawer } from '@/components/ui/drawer';
import { useToast } from '@/components/ui/toast';
import { api, ApiError } from '@/lib/client-api';
import { fmtDateTime, fmtInt, fmtSar } from '@/lib/format';
import type { ReconReport } from '@/lib/server/services/report';

type Row = ReconReport['rows'][number];
interface Batch { id: string; kind: string; fileName: string; cutoffAt: string | null; status: string; rowCount: number; accepted: number; rejected: number; createdAt: string; simulated: boolean }
const KINDS = ['ERP_SNAPSHOT', 'WMS_SNAPSHOT', 'EVENTS', 'COUNTS', 'ORDERS', 'MONTHLY_METRICS'] as const;
const SAMPLES: Record<string, string[]> = {
  ERP_SNAPSHOT: ['erp_snapshot_2026-12-10.csv', 'erp_snapshot_2026-12-11.csv'],
  WMS_SNAPSHOT: ['wms_snapshot_2026-12-10.csv', 'wms_snapshot_2026-12-11.csv'],
  EVENTS: ['events_2026-12-10.csv', 'events_2026-12-11.csv'],
  COUNTS: ['counts_history.csv'],
  ORDERS: ['orders_urgent_2026-12-11.csv', 'orders_2026-12-11.csv'],
  MONTHLY_METRICS: ['monthly_metrics.csv'],
};

export function useReason() {
  const { t } = useI18n();
  return (r: { code: string; params?: Record<string, string | number> }) => t(`reason.${r.code}`, r.params);
}

interface Preview { checksum: string; rowCount: number; acceptedCount: number; rejectedCount: number; duplicateEventCount: number; cutoffAt: string | null; duplicateOfBatchId: string | null; missingColumns: string[]; unknownColumns: string[]; errorCodes: Record<string, number>; errors: { rowNumber: number; field: string | null; code: string; message: string }[] }

function ImportDrawer({ open, setOpen, isDemo }: { open: boolean; setOpen: (v: boolean) => void; isDemo: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('ERP_SNAPSHOT');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<'preview' | 'commit' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ batchId: string; status: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => { setFile(null); setPreview(null); setErr(null); setDone(null); if (inputRef.current) inputRef.current.value = ''; };
  async function analyse(name: string, text: string, k = kind) {
    setFile({ name, text });
    setBusy('preview');
    setErr(null);
    setDone(null);
    try {
      setPreview(await api<Preview>('/api/v1/imports/preview', { body: { kind: k, fileName: name, text } }));
    } catch (x) {
      setPreview(null);
      setErr(x instanceof ApiError ? x.message : t('common.networkError'));
    } finally {
      setBusy(null);
    }
  }
  async function commit() {
    if (!file) return;
    setBusy('commit');
    setErr(null);
    try {
      const r = await api<{ batchId: string; status: string; preview: Preview }>('/api/v1/imports', { body: { kind, fileName: file.name, text: file.text } });
      setDone({ batchId: r.batchId, status: r.status });
      toast({ tone: 'success', title: t(`imports.committed.${r.status}`), detail: file.name });
      router.refresh();
    } catch (x) {
      setErr(x instanceof ApiError ? `${x.message}${x.requestId ? ' · ' + t('common.requestId', { id: x.requestId }) : ''}` : t('common.networkError'));
    } finally {
      setBusy(null);
    }
  }
  const blocking = preview && (preview.missingColumns.length > 0 || preview.acceptedCount === 0);
  return (
    <Drawer
      open={open}
      onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}
      title={t('imports.title')}
      description={t('imports.description')}
      footer={
        <>
          <Button variant="ghost" onClick={() => { setOpen(false); reset(); }}>{done ? t('common.close') : t('common.cancel')}</Button>
          {!done && (
            <Button variant="primary" onClick={commit} disabled={!preview || !!blocking} loading={busy === 'commit'}>
              {preview?.duplicateOfBatchId ? t('imports.commitDuplicate') : t('imports.commit', { n: fmtInt(preview?.acceptedCount ?? 0, locale)! })}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <Label htmlFor="imp-kind">{t('imports.kind')}</Label>
          <select id="imp-kind" className={inputCls} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); reset(); }}>
            {KINDS.map((k) => <option key={k} value={k}>{t(`imports.kinds.${k}`)}</option>)}
          </select>
          <p className="mt-1.5 text-dense text-ink-3">
            {t(`imports.kindHelp.${kind}`)}{' '}
            <a href={`/api/v1/imports/template?kind=${kind}`} className="font-semibold text-accent-ink underline">{t('imports.template')}</a>
          </p>
        </div>
        <div>
          <Label htmlFor="imp-file">{t('imports.file')}</Label>
          <input
            ref={inputRef}
            id="imp-file"
            type="file"
            accept=".csv,text/csv"
            className="block w-full text-dense text-ink-2 file:me-3 file:h-9 file:px-4 file:rounded-control file:border file:border-border-strong file:bg-surface file:text-body file:font-semibold file:text-ink hover:file:bg-surface-2"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 8 * 1024 * 1024) { setErr(t('imports.tooLarge')); return; }
              await analyse(f.name, await f.text());
            }}
          />
          {isDemo && (
            <div className="mt-3">
              <p className="text-dense text-ink-3">{t('imports.samples')}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {SAMPLES[kind]!.map((s) => (
                  <button key={s} className="press inline-flex items-center gap-1.5 h-8 px-3 rounded-control border border-border bg-surface-2 text-dense font-medium text-ink hover:border-border-strong" onClick={async () => {
                    const text = await api<string>(`/api/v1/imports/sample?file=${encodeURIComponent(s)}`);
                    await analyse(s, text);
                  }}>
                    <FileSpreadsheet className="size-3.5 text-ink-3" aria-hidden />
                    <Ltr>{s}</Ltr>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {busy === 'preview' && <p className="text-dense text-ink-3" role="status">{t('imports.analysing')}</p>}
        {err && <Notice tone="danger" title={t('imports.failed')}>{err}</Notice>}
        {preview && file && (
          <section aria-labelledby="pv-title" className="flex flex-col gap-4">
            <h3 id="pv-title" className="text-section font-semibold"><Ltr>{file.name}</Ltr></h3>
            {preview.duplicateOfBatchId && <Notice tone="info" title={t('imports.duplicateTitle')}>{t('imports.duplicateBody')}</Notice>}
            {preview.missingColumns.length > 0 && <Notice tone="danger" title={t('imports.missingColumns')}><Ltr>{preview.missingColumns.join(', ')}</Ltr></Notice>}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-panel border border-border p-4">
              {[
                ['imports.rows', preview.rowCount, 'text-ink'],
                ['imports.accepted', preview.acceptedCount, 'text-success'],
                ['imports.rejected', preview.rejectedCount, preview.rejectedCount ? 'text-danger' : 'text-ink'],
                ['imports.dupEvents', preview.duplicateEventCount, 'text-ink'],
              ].map(([k, v, c]) => (
                <div key={k as string}>
                  <dt className="text-meta text-ink-3">{t(k as string)}</dt>
                  <dd className={cx('mt-0.5 text-panel font-bold num', c as string)}>{fmtInt(v as number, locale)}</dd>
                </div>
              ))}
            </dl>
            {preview.cutoffAt && <p className="text-dense text-ink-2">{t('imports.cutoff', { time: fmtDateTime(preview.cutoffAt, locale)! })}</p>}
            {preview.unknownColumns.length > 0 && <p className="text-dense text-ink-3">{t('imports.unknownColumns')} <Ltr>{preview.unknownColumns.join(', ')}</Ltr></p>}
            {preview.errors.length > 0 && (
              <div>
                <p className="text-dense font-semibold text-ink">{t('imports.errorsTitle')}</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(preview.errorCodes).map(([c, n]) => <li key={c}><Chip tone="danger">{t(`importError.${c}`)} · {n}</Chip></li>)}
                </ul>
                <div className="mt-3 max-h-64 overflow-auto rounded-panel border border-border scroll-quiet">
                  <table className="w-full text-dense">
                    <thead className="bg-surface-2 text-ink-3 sticky top-0"><tr><th className="h-8 px-3 text-start font-semibold">{t('imports.row')}</th><th className="px-3 text-start font-semibold">{t('imports.field')}</th><th className="px-3 text-start font-semibold">{t('imports.problem')}</th></tr></thead>
                    <tbody>
                      {preview.errors.map((e, i) => (
                        <tr key={i} className="border-t border-border"><td className="h-8 px-3 num">{e.rowNumber}</td><td className="px-3"><Ltr>{e.field ?? '—'}</Ltr></td><td className="px-3 text-ink-2">{t(`importError.${e.code}`)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-meta text-ink-3">{t('imports.rejectedNote')}</p>
              </div>
            )}
          </section>
        )}
        {done && (
          <Notice tone="success" title={t(`imports.committed.${done.status}`)} action={done.status === 'PARTIAL' ? <a className="text-dense font-semibold underline" href={`/api/v1/imports/${done.batchId}/errors`}>{t('imports.downloadRejected')}</a> : undefined}>
            {t('imports.nextStep')}
          </Notice>
        )}
      </div>
    </Drawer>
  );
}

function RowDrawer({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const reason = useReason();
  return (
    <Drawer
      open={!!row}
      onOpenChange={(v) => !v && onClose()}
      title={row ? <span><Ltr>{row.skuCode}</Ltr> · {locale === 'ar' ? row.skuNameAr : row.skuName}</span> : ''}
      description={row ? t(`recon.bucket.${row.bucket}`) : undefined}
      footer={row?.caseId ? <Link href={`/exceptions/${row.caseId}`} className="press inline-flex items-center h-9 px-4 rounded-control bg-primary text-white text-body font-semibold hover:bg-primary-hover">{t('recon.openCase', { id: row.caseNo! })}</Link> : undefined}
    >
      {row && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">
            <StateChip kind="class" value={row.classification} />
            <StateChip kind="phys" value={row.physicalState} />
          </div>
          <ThreeTruths erp={row.erp} wms={row.wms} shelf={row.physical} shelfState={row.physicalState === 'STALE' ? 'STALE' : row.physicalState === 'PARTIAL' ? 'PARTIAL' : row.physicalState === 'NONE' ? 'NOT_COUNTED' : null} />
          <section>
            <h3 className="text-section font-semibold">{t('recon.why')}</h3>
            <ul className="mt-2 flex flex-col gap-1.5 text-body text-ink-2 list-disc ps-5">
              {row.reasons.length ? row.reasons.map((r, i) => <li key={i}>{reason(r)}</li>) : <li>{t('reason.MATCHED')}</li>}
            </ul>
            {row.pendingDueAt && <p className="mt-2 text-dense font-semibold text-info">{t('recon.pendingDue', { time: fmtDateTime(row.pendingDueAt, locale)! })}</p>}
            {row.valueHalalas !== null && row.erpWmsDelta !== 0 && <p className="mt-2 text-dense text-ink-3">{t('recon.gapValue', { value: fmtSar(row.valueHalalas, locale)! })}</p>}
          </section>
          <section>
            <h3 className="text-section font-semibold">{t('recon.locations')}</h3>
            {row.locations.length === 0 ? (
              <p className="mt-2 text-dense text-ink-3">{t('recon.noLocations')}</p>
            ) : (
              <div tabIndex={0} className="mt-2 overflow-x-auto rounded-panel border border-border">
                <table className="w-full text-dense">
                  <thead className="bg-surface-2 text-ink-3"><tr>
                    <th className="h-8 px-3 text-start font-semibold">{t('recon.col.location')}</th>
                    <th className="px-3 text-end font-semibold">WMS</th>
                    <th className="px-3 text-end font-semibold">{t('recon.col.counted')}</th>
                    <th className="px-3 text-end font-semibold">{t('recon.col.rolled')}</th>
                    <th className="px-3 text-start font-semibold">{t('recon.col.countedAt')}</th>
                  </tr></thead>
                  <tbody>
                    {row.locations.map((l) => (
                      <tr key={l.locationId} className="border-t border-border">
                        <td className="h-9 px-3"><Ltr className="font-semibold">{l.locationCode}</Ltr> <span className="ms-1"><StateChip kind="phys" value={l.state === 'NOT_COUNTED' ? 'NONE' : l.state} /></span></td>
                        <td className="px-3 text-end"><Qty value={l.wmsQty} /></td>
                        <td className="px-3 text-end"><Qty value={l.observedQty} unknownLabel="—" /></td>
                        <td className="px-3 text-end"><Qty value={l.rolledForwardQty} unknownLabel="—" /></td>
                        <td className="px-3 text-ink-3">{fmtDateTime(l.countedAt, locale) ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-meta text-ink-3">{t('recon.locationsNote')}</p>
          </section>
        </div>
      )}
    </Drawer>
  );
}

export function ReconciliationView({ report, batches, canImport, isDemo, initialQuery, waiting = [] }: { report: ReconReport | null; batches: Batch[]; canImport: boolean; isDemo: boolean; initialQuery: string; waiting?: { id: string; kind: string; fileName: string; cutoffAt: string }[] }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [imp, setImp] = useState(false);
  const [running, setRunning] = useState(false);
  const [filter, setFilter] = useState<string>('ISSUES');
  const [q, setQ] = useState(initialQuery);
  const [sel, setSel] = useState<Row | null>(null);

  const rows = useMemo(() => {
    if (!report) return [];
    const term = q.trim().toUpperCase();
    return report.rows.filter((r) => {
      if (term && !r.skuCode.includes(term) && !r.skuName.toUpperCase().includes(term)) return false;
      if (filter === 'ALL') return true;
      if (filter === 'ISSUES') return r.classification !== 'MATCHED' || r.physicalState === 'MISMATCH';
      if (filter === 'SHELF') return r.physicalState === 'MISMATCH';
      return r.classification === filter;
    });
  }, [report, q, filter]);

  async function run() {
    setRunning(true);
    try {
      const r = await api<{ runId: string; reused: boolean; casesOpened?: number }>('/api/v1/reconciliation/run', { body: {} });
      toast({ tone: 'success', title: r.reused ? t('recon.reused') : t('recon.ran', { n: r.casesOpened ?? 0 }) });
      router.refresh();
    } catch (x) {
      toast({ tone: 'error', title: t('recon.runFailed'), detail: x instanceof ApiError ? x.message : t('common.networkError') });
    } finally {
      setRunning(false);
    }
  }

  const counts: Record<string, number> = {};
  report?.rows.forEach((r) => { counts[r.classification] = (counts[r.classification] ?? 0) + 1; });
  const issues = report?.rows.filter((r) => r.classification !== 'MATCHED' || r.physicalState === 'MISMATCH').length ?? 0;
  const shelf = report?.rows.filter((r) => r.physicalState === 'MISMATCH').length ?? 0;
  const erpB = report?.batches.find((b) => b.kind === 'ERP_SNAPSHOT');
  const wmsB = report?.batches.find((b) => b.kind === 'WMS_SNAPSHOT');

  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader
        title={t('recon.title')}
        scope={report ? t('recon.scope', { cutoff: fmtDateTime(report.run.cutoffAt, locale)!, erp: erpB?.fileName ?? '—', wms: wmsB?.fileName ?? '—' }) : t('recon.noRun')}
        actions={
          <>
            {canImport && <Button onClick={() => setImp(true)}><FileUp className="size-4" aria-hidden />{t('recon.import')}</Button>}
            {canImport && <Button variant="primary" onClick={run} loading={running}><Play className="size-4" aria-hidden />{t('recon.run')}</Button>}
          </>
        }
      />
      {waiting.length > 0 && (
        <div className="mb-5">
          <Notice tone="warning" title={t('recon.waitingTitle')}>
            {waiting.map((b) => (
              <span key={b.id} className="block">
                {t('recon.waitingBody', { source: t(`imports.kinds.${b.kind}`), time: fmtDateTime(b.cutoffAt, locale)!, other: t(b.kind === 'ERP_SNAPSHOT' ? 'imports.kinds.WMS_SNAPSHOT' : 'imports.kinds.ERP_SNAPSHOT') })} <Ltr className="text-ink-3">{b.fileName}</Ltr>
              </span>
            ))}
          </Notice>
        </div>
      )}
      {(erpB?.fileName.startsWith('SIMULATED') || wmsB?.fileName.startsWith('SIMULATED')) && (
        <div className="mb-5"><Notice tone="accent" title={t('recon.simulatedTitle')}>{t('recon.simulatedBody')}</Notice></div>
      )}
      {!report ? (
        <Panel><EmptyState title={t('recon.emptyTitle')} action={canImport && <Button variant="primary" onClick={() => setImp(true)}>{t('recon.import')}</Button>}>{t('recon.emptyBody')}</EmptyState></Panel>
      ) : (
        <div className="flex flex-col gap-5">
          <Panel bodyClass="p-0">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-border no-print">
              <div role="tablist" aria-label={t('recon.filterAria')} className="flex flex-wrap gap-1.5">
                {[
                  ['ISSUES', t('recon.filter.issues'), issues],
                  ['SHELF', t('recon.filter.shelf'), shelf],
                  ...Object.keys(CLASS_TONE).filter((k) => counts[k]).map((k) => [k, t(`enum.class.${k}`), counts[k]!] as const),
                  ['ALL', t('common.all'), report.rows.length],
                ].map(([k, label, n]) => (
                  <button key={k as string} role="tab" aria-selected={filter === k} onClick={() => setFilter(k as string)} className={cx('press inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-dense font-medium', filter === k ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-2 border-border hover:border-border-strong')}>
                    {label}<span className={cx('num font-semibold', filter === k ? 'text-white/80' : 'text-ink-3')}>{n}</span>
                  </button>
                ))}
              </div>
              <div className="ms-auto flex items-center gap-2">
                <label className="relative">
                  <span className="sr-only">{t('recon.searchLabel')}</span>
                  <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 size-4 text-ink-3" aria-hidden />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('recon.searchPh')} className={cx(inputCls, 'h-9 w-56 ps-8')} />
                </label>
                <a href="/api/v1/reconciliation/export" className="press inline-flex items-center gap-1.5 h-9 px-3 rounded-control border border-border-strong bg-surface text-dense font-semibold hover:bg-surface-2"><Download className="size-4" aria-hidden />{t('common.downloadCsv')}</a>
                <Button size="md" variant="ghost" onClick={() => window.print()}><Printer className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">{t('common.print')}</span></Button>
              </div>
            </div>
            <div tabIndex={0} className="overflow-x-auto scroll-quiet">
              <table className="w-full text-dense">
                <caption className="sr-only">{t('recon.title')}</caption>
                <thead className="bg-surface-2 text-ink-3">
                  <tr>
                    <th scope="col" className="h-9 px-4 text-start font-semibold">{t('tower.col.sku')}</th>
                    <th scope="col" className="px-3 text-end font-semibold">ERP</th>
                    <th scope="col" className="px-3 text-end font-semibold">WMS</th>
                    <th scope="col" className="px-3 text-end font-semibold">{t('truths.shelf')}</th>
                    <th scope="col" className="px-3 text-end font-semibold">{t('recon.col.erpWms')}</th>
                    <th scope="col" className="px-3 text-end font-semibold">{t('recon.col.wmsShelf')}</th>
                    <th scope="col" className="px-3 text-start font-semibold">{t('recon.col.records')}</th>
                    <th scope="col" className="px-3 text-start font-semibold">{t('recon.col.shelf')}</th>
                    <th scope="col" className="px-4 text-start font-semibold">{t('recon.col.case')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => setSel(r)} className="border-t border-border hover:bg-surface-2 cursor-pointer">
                      <td className="h-11 px-4">
                        <button className="text-start font-semibold text-ink hover:text-accent-ink hover:underline" onClick={(e) => { e.stopPropagation(); setSel(r); }}>
                          <Ltr>{r.skuCode}</Ltr>
                        </button>
                        <span className="block text-meta text-ink-3 truncate max-w-[220px]">{locale === 'ar' ? r.skuNameAr : r.skuName}</span>
                      </td>
                      <td className="px-3 text-end"><Qty value={r.erp} /></td>
                      <td className="px-3 text-end"><Qty value={r.wms} /></td>
                      <td className="px-3 text-end"><Qty value={r.physical} unknownLabel="—" /></td>
                      <td className="px-3 text-end"><Delta value={r.erpWmsDelta} /></td>
                      <td className="px-3 text-end">{r.wmsPhysDelta === null ? <span className="text-ink-3">—</span> : <Delta value={r.wmsPhysDelta} />}</td>
                      <td className="px-3"><StateChip kind="class" value={r.classification} /></td>
                      <td className="px-3"><StateChip kind="phys" value={r.physicalState} /></td>
                      <td className="px-4">{r.caseNo ? <Link onClick={(e) => e.stopPropagation()} href={`/exceptions/${r.caseId}`} className="font-semibold text-accent-ink hover:underline"><Ltr>{r.caseNo}</Ltr></Link> : <span className="text-ink-3">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <EmptyState title={t('recon.noRows')}>{t('recon.noRowsBody')}</EmptyState>}
            </div>
            <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('recon.definitions')}</p>
          </Panel>

          <Panel title={t('recon.batchesTitle')} bodyClass="p-0">
            <div tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-dense">
                <thead className="bg-surface-2 text-ink-3"><tr>
                  <th className="h-9 px-4 text-start font-semibold">{t('recon.col.file')}</th>
                  <th className="px-3 text-start font-semibold">{t('imports.kind')}</th>
                  <th className="px-3 text-start font-semibold">{t('recon.col.cutoff')}</th>
                  <th className="px-3 text-end font-semibold">{t('imports.accepted')}</th>
                  <th className="px-3 text-end font-semibold">{t('imports.rejected')}</th>
                  <th className="px-4 text-start font-semibold">{t('recon.col.status')}</th>
                </tr></thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-t border-border">
                      <td className="h-10 px-4"><Ltr className="font-medium">{b.fileName}</Ltr>{b.simulated && <Chip tone="accent" className="ms-2">{t('common.simulated')}</Chip>}</td>
                      <td className="px-3 text-ink-2">{t(`imports.kinds.${b.kind}`)}</td>
                      <td className="px-3 text-ink-2">{fmtDateTime(b.cutoffAt, locale) ?? '—'}</td>
                      <td className="px-3 text-end num">{fmtInt(b.accepted, locale)}</td>
                      <td className="px-3 text-end num">{b.rejected ? <a href={`/api/v1/imports/${b.id}/errors`} className="font-semibold text-danger underline">{fmtInt(b.rejected, locale)}</a> : '0'}</td>
                      <td className="px-4"><Status tone={b.status === 'ACCEPTED' ? 'success' : b.status === 'PARTIAL' ? 'warning' : b.status === 'DUPLICATE' ? 'neutral' : 'danger'}>{t(`imports.status.${b.status}`)}</Status></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
      <ImportDrawer open={imp} setOpen={setImp} isDemo={isDemo} />
      <RowDrawer row={sel} onClose={() => setSel(null)} />
    </div>
  );
}
