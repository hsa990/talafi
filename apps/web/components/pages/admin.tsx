'use client';
import { Fragment, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, cx, inputCls, Label, Ltr, Notice, PageHeader, Panel } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { api, errText } from '@/lib/client-api';
import { fmtDateTime } from '@/lib/format';
import type { AdminView, AuditLog } from '@/lib/server/services/admin';

const RULES = ['postingGraceMins', 'physicalStaleHours', 'dispatchSlaHours', 'correctionBufferMins'] as const;

function SiteRules({ site, canEdit }: { site: AdminView['sites'][number]; canEdit: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(RULES.map((k) => [k, String(site[k])])));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = RULES.some((k) => vals[k] !== String(site[k]));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/v1/admin/sites/${site.id}`, { method: 'PATCH', body: { ...Object.fromEntries(RULES.map((k) => [k, Number(vals[k])])), reason } });
      toast({ tone: 'success', title: t('admin.rulesSaved') });
      setReason('');
      router.refresh();
    } catch (x) {
      setErr(errText(t, x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {RULES.map((k) => (
          <div key={k}>
            <Label htmlFor={`r-${k}`}>{t(`admin.rule.${k}`)}</Label>
            <input id={`r-${k}`} inputMode="numeric" disabled={!canEdit} className={inputCls} value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: e.target.value.replace(/\D/g, '') })} />
            <p className="mt-1 text-meta text-ink-3">{t(`admin.ruleHint.${k}`)}</p>
          </div>
        ))}
      </div>
      {canEdit && dirty && (
        <div>
          <Label htmlFor="r-reason">{t('admin.reason')}</Label>
          <textarea id="r-reason" rows={2} className={cx(inputCls, 'h-auto py-2')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      {err && <Notice tone="danger" title={t('admin.rulesFailed')}>{err}</Notice>}
      {canEdit ? <div><Button type="submit" variant="primary" disabled={!dirty || reason.trim().length < 5} loading={busy}>{t('admin.saveRules')}</Button></div> : <p className="text-meta text-ink-3">{t('admin.readOnly')}</p>}
    </form>
  );
}

function AuditTable({ initial }: { initial: AuditLog }) {
  const { t, locale } = useI18n();
  const [log, setLog] = useState(initial);
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function load(more: boolean, ent = entity, act = action) {
    setBusy(true);
    const q = new URLSearchParams({ limit: '25', ...(ent ? { entity: ent } : {}), ...(act ? { action: act } : {}), ...(more && log.nextBefore ? { before: log.nextBefore } : {}) });
    try {
      const r = await api<AuditLog>(`/api/v1/admin/audit?${q}`);
      setLog(more ? { ...r, rows: [...log.rows, ...r.rows] } : r);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap gap-3 px-4 py-3 border-b border-border">
        <div className="w-full sm:w-60"><select aria-label={t('admin.filterEntity')} className={cx(inputCls, 'h-9')} value={entity} onChange={(e) => { setEntity(e.target.value); void load(false, e.target.value, action); }}>
          <option value="">{t('admin.allEntities')}</option>
          {initial.entities.map((x) => <option key={x} value={x}>{x}</option>)}
        </select></div>
        <div className="w-full sm:w-60"><select aria-label={t('admin.filterAction')} className={cx(inputCls, 'h-9')} value={action} onChange={(e) => { setAction(e.target.value); void load(false, entity, e.target.value); }}>
          <option value="">{t('admin.allActions')}</option>
          {initial.actions.map((x) => <option key={x} value={x}>{x}</option>)}
        </select></div>
      </div>
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full text-dense">
          <thead className="bg-surface-2 text-ink-3"><tr>
            <th className="h-9 px-4 text-start font-semibold">{t('admin.col.time')}</th>
            <th className="px-3 text-start font-semibold">{t('admin.col.actor')}</th>
            <th className="px-3 text-start font-semibold">{t('admin.col.action')}</th>
            <th className="px-3 text-start font-semibold">{t('admin.col.entity')}</th>
            <th className="px-3 text-start font-semibold">{t('admin.col.reason')}</th>
            <th className="w-10" />
          </tr></thead>
          <tbody>
            {log.rows.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-t border-border">
                  <td className="h-10 px-4 whitespace-nowrap num text-ink-2">{fmtDateTime(r.at, locale)}</td>
                  <td className="px-3">{r.actor ? (locale === 'ar' ? r.actor.nameAr : r.actor.name) : <span className="text-ink-3">{t('admin.system')}</span>}{r.role && <span className="block text-meta text-ink-3">{t(`role.${r.role}`)}</span>}</td>
                  <td className="px-3"><Ltr className="font-semibold">{r.action}</Ltr></td>
                  <td className="px-3 text-ink-2"><Ltr>{r.entity}</Ltr> <Ltr className="text-meta text-ink-3">{r.entityId.slice(0, 8)}</Ltr></td>
                  <td className="px-3 text-ink-2 max-w-[280px] truncate" title={r.reason ?? undefined}>{r.reason ?? '—'}</td>
                  <td className="px-2">{(r.prev != null || r.next != null) && (
                    <button type="button" aria-expanded={open === r.id} aria-label={t('admin.showChange')} onClick={() => setOpen(open === r.id ? null : r.id)} className="press size-8 inline-flex items-center justify-center rounded-control hover:bg-surface-2">
                      <ChevronDown className={cx('size-4 transition-transform duration-150', open === r.id && 'rotate-180')} aria-hidden />
                    </button>
                  )}</td>
                </tr>
                {open === r.id && (
                  <tr className="bg-surface-2/60">
                    <td colSpan={6} className="px-4 py-3">
                      <div className="grid gap-3 md:grid-cols-2" dir="ltr">
                        <div><p className="text-meta text-ink-3 mb-1">{t('admin.before')}</p><pre className="text-meta whitespace-pre-wrap break-all">{r.prev == null ? '—' : JSON.stringify(r.prev, null, 2)}</pre></div>
                        <div><p className="text-meta text-ink-3 mb-1">{t('admin.after')}</p><pre className="text-meta whitespace-pre-wrap break-all">{r.next == null ? '—' : JSON.stringify(r.next, null, 2)}</pre></div>
                      </div>
                      <p className="mt-2 text-meta text-ink-3">{t('admin.correlation')} <Ltr>{r.correlationId}</Ltr></p>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-border text-meta text-ink-3">
        <span>{t('admin.auditNote')}</span>
        {log.nextBefore && <Button variant="secondary" size="sm" loading={busy} onClick={() => load(true)}>{t('admin.more')}</Button>}
      </div>
    </>
  );
}

export function AdminPage({ data, initialLog }: { data: AdminView; initialLog: AuditLog }) {
  const { t, locale } = useI18n();
  return (
    <div className="mx-auto max-w-[90rem]">
      <PageHeader title={t('admin.title')} scope={t('admin.scope')} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        <Panel title={t('admin.people')} bodyClass="p-0 overflow-x-auto">
          <table className="w-full text-dense">
            <thead className="bg-surface-2 text-ink-3"><tr><th className="h-9 px-4 text-start font-semibold">{t('admin.col.person')}</th><th className="px-3 text-start font-semibold">{t('admin.col.role')}</th><th className="px-4 text-start font-semibold">{t('admin.col.scope')}</th></tr></thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.id} className="border-t border-border">
                  <td className="h-11 px-4"><span className="font-semibold">{locale === 'ar' ? m.user.nameAr : m.user.name}</span><Ltr className="block text-meta text-ink-3">{m.user.email}</Ltr></td>
                  <td className="px-3">{t(`role.${m.role}`)}</td>
                  <td className="px-4 text-ink-2">{m.client ? t('admin.clientOnly', { c: m.client }) : m.user.qualifications.length ? m.user.qualifications.map((q) => t(`qual.${q}`)).join(', ') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('admin.peopleNote')}</p>
        </Panel>
        <div className="flex flex-col gap-5 min-w-0">
          {data.sites.map((s) => (
            <Panel key={s.id} title={t('admin.siteRules', { site: locale === 'ar' ? s.nameAr : s.name })} bodyClass="p-5"><SiteRules site={s} canEdit={data.canEdit} /></Panel>
          ))}
          <Panel title={t('admin.mappings')} bodyClass="p-0 overflow-x-auto">
            <table className="w-full text-dense">
              <thead className="bg-surface-2 text-ink-3"><tr><th className="h-9 px-4 text-start font-semibold">{t('admin.col.source')}</th><th className="px-3 text-start font-semibold">{t('admin.col.raw')}</th><th className="px-4 text-start font-semibold">{t('admin.col.meaning')}</th></tr></thead>
              <tbody>{data.mappings.map((m) => (
                <tr key={m.id} className="border-t border-border"><td className="h-9 px-4">{m.source}</td><td className="px-3"><Ltr>{m.rawStatus}</Ltr></td><td className="px-4"><Chip tone={m.status === 'SELLABLE' ? 'success' : 'neutral'}>{t(`stockStatus.${m.status}`)}</Chip></td></tr>
              ))}</tbody>
            </table>
            <p className="px-4 py-3 border-t border-border text-meta text-ink-3">{t('admin.aliases', { list: data.aliases.map((a) => `${a.source} ${a.count}`).join(' · ') || '0' })}</p>
          </Panel>
        </div>
      </div>
      <div className="mt-5"><Panel title={t('admin.audit')} bodyClass="p-0"><AuditTable initial={initialLog} /></Panel></div>
    </div>
  );
}
