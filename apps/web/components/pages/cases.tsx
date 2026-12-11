'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, EmptyState, Ltr, PageHeader, Panel } from '@/components/ui/primitives';
import { StateChip } from '@/components/ui/data';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { ageLabel } from '@/lib/format';

interface CaseRow { id: string; caseNo: string; title: string; state: string; priority: number; skuCode: string; skuName: string; skuNameAr: string; rootCauseCode: string | null; rootCauseStatus: string; openedAt: string; resolvedAt: string | null; ageHours: number; pendingApproval: boolean }

export async function downloadInstructions(t: (k: string, p?: Record<string, string | number>) => string, toast: ReturnType<typeof useToast>) {
  try {
    const r = await api<Response>('/api/v1/corrections/export', { body: {}, raw: true });
    const n = Number(r.headers.get('x-instruction-count') ?? 0);
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'instructions.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    toast({ tone: 'success', title: n ? t('cases.exported', { n }) : t('cases.exportedNone') });
    return n;
  } catch (x) {
    toast({ tone: 'error', title: t('cases.exportFailed'), detail: errText(t, x) });
    return 0;
  }
}

export function CaseList({ cases, state, role }: { cases: CaseRow[]; state: string; role: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const awaiting = cases.filter((c) => c.state === 'AWAITING_APPROVAL').length;
  const [cause, setCause] = useState<string | null>(null);
  const groups = Object.entries(cases.reduce<Record<string, number>>((a, c) => ((a[c.rootCauseCode ?? '_'] = (a[c.rootCauseCode ?? '_'] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
  const maxG = groups[0]?.[1] ?? 1;
  const shown = cause ? cases.filter((c) => (c.rootCauseCode ?? '_') === cause) : cases;
  const causeLabel = (k: string) => (k === '_' ? t('cases.causeNone') : t(`cause.${k}`));
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader
        title={t('cases.title')}
        scope={t('cases.scope')}
        actions={role !== 'CLIENT_VIEWER' && role !== 'TENANT_ADMIN' && (
          <Button onClick={async () => { setBusy(true); await downloadInstructions(t, toast); setBusy(false); }} loading={busy}><Download className="size-4" aria-hidden />{t('cases.export')}</Button>
        )}
      />
      <Panel bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-border">
          <nav className="flex gap-1.5" aria-label={t('recon.filterAria')}>
            {(['open', 'closed', 'all'] as const).map((s) => (
              <Link key={s} href={`/exceptions?state=${s}`} aria-current={state === s ? 'page' : undefined} className={cx('press inline-flex items-center h-8 px-3 rounded-full border text-dense font-medium', state === s ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-2 border-border hover:border-border-strong')}>
                {t(`cases.filter.${s}`)}
              </Link>
            ))}
          </nav>
          {awaiting > 0 && <Chip tone="accent">{t('cases.awaiting', { n: awaiting })}</Chip>}
          <p className="ms-auto text-dense text-ink-3">{t('cases.order')}</p>
        </div>
        {groups.length > 1 && (
          <div className="px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-dense font-semibold">{t('cases.byCause')}</h2>
              {cause && <button type="button" onClick={() => setCause(null)} className="press text-meta font-semibold text-accent-ink underline underline-offset-2">{t('cases.allCauses')}</button>}
            </div>
            <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map(([k, n]) => (
                <li key={k}>
                  <button type="button" aria-pressed={cause === k} onClick={() => setCause(cause === k ? null : k)} className={cx('press group w-full grid grid-cols-[minmax(0,10rem)_1fr_2rem] items-center gap-3 rounded-[6px] px-1.5 py-1 text-start', cause === k ? 'bg-accent-soft' : 'hover:bg-surface-2', cause && cause !== k && 'opacity-55')}>
                    <span className="truncate text-dense text-ink-2">{causeLabel(k)}</span>
                    <span className="h-2 rounded-full bg-surface-2 overflow-hidden"><span className="cause-bar block h-full rounded-full bg-accent" style={{ transform: `scaleX(${n / maxG})` }} /></span>
                    <span className="text-dense font-semibold text-end num">{n}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {cases.length === 0 ? <EmptyState title={t('cases.emptyTitle')}>{t('cases.emptyBody')}</EmptyState> : (
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-dense">
              <thead className="bg-surface-2 text-ink-3"><tr>
                <th className="h-9 px-4 text-start font-semibold">{t('cases.col.case')}</th>
                <th className="px-3 text-start font-semibold">{t('tower.col.sku')}</th>
                <th className="px-3 text-start font-semibold">{t('cases.col.issue')}</th>
                <th className="px-3 text-start font-semibold">{t('cases.col.state')}</th>
                <th className="px-3 text-start font-semibold">{t('cases.col.cause')}</th>
                <th className="px-4 text-end font-semibold">{t('cases.col.age')}</th>
              </tr></thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="border-t border-border hover:bg-surface-2">
                    <td className="h-12 px-4 whitespace-nowrap"><Link href={`/exceptions/${c.id}`} className="font-semibold text-ink hover:text-accent-ink hover:underline"><Ltr>{c.caseNo}</Ltr></Link>{c.priority <= 1 && <span className="ms-2"><Chip tone="danger">{t('cases.urgent')}</Chip></span>}</td>
                    <td className="px-3"><Ltr className="font-medium">{c.skuCode}</Ltr><span className="block text-meta text-ink-3 truncate max-w-[200px]">{locale === 'ar' ? c.skuNameAr : c.skuName}</span></td>
                    <td className="px-3 text-ink-2 max-w-[320px]">{t(`enum.class.${c.title.split(' ')[1] ?? ''}`)}</td>
                    <td className="px-3"><StateChip kind="case" value={c.state} /></td>
                    <td className="px-3 text-ink-2">{c.rootCauseCode ? <>{t(`cause.${c.rootCauseCode}`)} <span className="text-ink-3">· {t(`enum.hyp.${c.rootCauseStatus}`)}</span></> : <span className="text-ink-3">{t('cases.causeUnknown')}</span>}</td>
                    <td className="px-4 text-end num text-ink-3 whitespace-nowrap">{ageLabel(c.ageHours, t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
