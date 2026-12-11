'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {
  Activity, BarChart3, ClipboardCheck, FlaskConical, GitCompareArrows, Languages, ListChecks, LogOut, Menu as MenuIcon, PackageSearch, Radar, Search, Settings2, ShieldAlert, UserRound, X,
  Workflow, PackageX, MessagesSquare, Presentation, BookOpenCheck, ArrowLeft,
} from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Mark, Wordmark } from '@/components/brand/mark';
import { cx, Kbd } from '@/components/ui/primitives';
import { api } from '@/lib/client-api';
import type { NavItem } from '@/lib/nav';

const ICONS = { tower: Radar, recon: GitCompareArrows, orders: PackageSearch, predict: Activity, priority: ListChecks, agent: Workflow, cases: ShieldAlert, field: ClipboardCheck, insights: BarChart3, lab: FlaskConical, admin: Settings2, returns: PackageX, copilot: MessagesSquare };

export interface ShellInfo {
  userName: string;
  role: string;
  site: string;
  shift: string;
  isDemo: boolean;
  freshness: { erp: string | null; wms: string | null; erpAgeH: number | null; wmsAgeH: number | null; staleHours: number };
  intel: 'ready' | 'degraded' | 'unavailable';
  nowLabel: string;
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const groups: NavItem['group'][] = ['operate', 'improve', 'system'];
  return (
    <nav aria-label={t('shell.mainNav')} className="flex flex-col gap-5">
      {groups.map((g) => {
        const gi = items.filter((i) => i.group === g);
        if (!gi.length) return null;
        return (
          <div key={g}>
            <p className="px-3 mb-1 text-meta text-nav-muted">{t(`nav.group.${g}`)}</p>
            <ul className="flex flex-col gap-0.5">
              {gi.map((i) => {
                const Icon = ICONS[i.icon];
                const active = path === i.href || path.startsWith(i.href + '/');
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cx(
                        'flex items-center gap-3 h-9 px-3 rounded-control text-body font-medium transition-colors duration-150',
                        active ? 'bg-nav-hover text-white' : 'text-nav-ink/85 hover:bg-nav-hover hover:text-white',
                      )}
                    >
                      <Icon className={cx('size-4 shrink-0', active ? 'text-accent' : 'text-nav-muted')} aria-hidden />
                      <span className="truncate">{t(`nav.${i.key}`)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** Entry points to the two presentation surfaces; full-page navigation because they live outside the app shell. */
function PresentLinks() {
  const { t } = useI18n();
  const cls = 'flex items-center gap-3 h-9 px-3 rounded-control text-body font-medium text-nav-ink/85 hover:bg-nav-hover hover:text-white transition-colors duration-150';
  return (
    <div className="border-t border-white/10 pt-3">
      <p className="px-3 mb-1 text-meta text-nav-muted">{t('present.group')}</p>
      <a href="/presentation" className={cls}><Presentation className="size-4 shrink-0 text-nav-muted" aria-hidden /><span className="truncate">{t('present.presentation')}</span></a>
      <a href="/judges" className={cls}><BookOpenCheck className="size-4 shrink-0 text-nav-muted" aria-hidden /><span className="truncate">{t('present.judges')}</span></a>
    </div>
  );
}

/** Shown only after the presenter jumped from the deck into the product; returns to the same scene. */
function readDeckScene(): number | null {
  try {
    const s = JSON.parse(localStorage.getItem('talafi.presentation.v1') ?? 'null') as { v?: number; away?: boolean; scene?: number } | null;
    return s?.v === 1 && s.away ? (s.scene ?? 0) + 1 : null;
  } catch {
    return null; // no saved deck
  }
}
const noSubscribe = () => () => {};

function BackToPresentation() {
  const { t } = useI18n();
  const scene = useSyncExternalStore(noSubscribe, readDeckScene, () => null);
  if (scene === null) return null;
  return (
    <a href="/presentation" className="back-pill press no-print fixed bottom-5 end-5 z-40 inline-flex items-center gap-2 h-11 ps-3.5 pe-4 rounded-full bg-primary text-white shadow-float text-dense font-semibold hover:bg-[#0b201d]">
      <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
      {t('present.back', { n: scene })}
      <kbd className="ms-1 rounded-[4px] bg-white/15 px-1.5 text-meta font-semibold">B</kbd>
    </a>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-3 h-14 text-white rounded-control">
      <span className="grid place-items-center size-8 rounded-control bg-accent/20 text-accent">
        <Mark size={20} />
      </span>
      <Wordmark className="text-section" />
    </Link>
  );
}

function CommandPalette({ items, open, setOpen }: { items: NavItem[]; open: boolean; setOpen: (v: boolean) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const cmds = useMemo(() => {
    const base = items.map((i) => ({ id: i.href, label: t(`nav.${i.key}`), hint: t('cmd.goTo'), run: () => router.push(i.href) }));
    const term = q.trim().toLowerCase();
    const extra: typeof base = [];
    if (/^ex-?\d+/i.test(term)) extra.push({ id: 'case', label: t('cmd.openCase', { id: term.toUpperCase() }), hint: t('cmd.search'), run: () => router.push(`/exceptions?q=${encodeURIComponent(term.toUpperCase())}`) });
    if (/^(sku-|so-)/i.test(term)) extra.push({ id: 'find', label: t('cmd.findRef', { id: term.toUpperCase() }), hint: t('cmd.search'), run: () => router.push(`/reconciliation?q=${encodeURIComponent(term.toUpperCase())}`) });
    const go = (href: string) => () => { window.location.href = href; };
    const present = [
      { id: '/presentation', label: t('present.presentation'), hint: t('present.hint'), run: go('/presentation') },
      { id: '/presentation?view=presenter', label: t('present.presenterView'), hint: t('present.hint'), run: go('/presentation?view=presenter') },
      { id: '/judges', label: t('present.judges'), hint: t('present.hint'), run: go('/judges') },
    ];
    return [...extra, ...[...base, ...present].filter((c) => !term || c.label.toLowerCase().includes(term))];
  }, [items, q, router, t]);
  return (
    <Dialog.Root open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQ(''); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/30" />
        <Dialog.Content className="fixed z-50 top-[14vh] start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-[min(560px,92vw)] rounded-dialog bg-surface shadow-float border border-border overflow-hidden" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">{t('cmd.title')}</Dialog.Title>
          <div className="flex items-center gap-2 px-4 h-12 border-b border-border">
            <Search className="size-4 text-ink-3" aria-hidden />
            <input
              autoFocus
              value={q}
              onChange={(e) => { setQ(e.target.value); setSel(0); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(cmds.length - 1, s + 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
                if (e.key === 'Enter' && cmds[sel]) { cmds[sel]!.run(); setOpen(false); setQ(''); }
              }}
              placeholder={t('cmd.placeholder')}
              aria-label={t('cmd.placeholder')}
              role="combobox"
              aria-expanded="true"
              aria-controls="cmd-list"
              aria-activedescendant={cmds[sel] ? `cmd-${sel}` : undefined}
              className="flex-1 h-full bg-transparent text-body outline-none"
            />
          </div>
          <ul id="cmd-list" role="listbox" className="max-h-[50vh] overflow-auto p-2 scroll-quiet">
            {cmds.map((c, i) => (
              <li key={c.id + i} id={`cmd-${i}`} role="option" aria-selected={i === sel}>
                <button
                  onMouseEnter={() => setSel(i)}
                  onClick={() => { c.run(); setOpen(false); setQ(''); }}
                  className={cx('w-full flex items-center justify-between h-10 px-3 rounded-control text-start text-body', i === sel ? 'bg-accent-soft text-ink' : 'text-ink-2')}
                >
                  <span>{c.label}</span>
                  <span className="text-meta text-ink-3">{c.hint}</span>
                </button>
              </li>
            ))}
            {!cmds.length && <li className="px-3 py-6 text-body text-ink-3">{t('cmd.empty')}</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Shell({ items, info, children }: { items: NavItem[]; info: ShellInfo; children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const path = usePathname();
  const [cmd, setCmd] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const current = items.find((i) => path === i.href || path.startsWith(i.href + '/'));

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement | null;
      const typing = !!tgt && (tgt.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName));
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'b' && document.querySelector('.back-pill')) {
        window.location.href = '/presentation';
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmd((v) => !v);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const switchLocale = useCallback(async () => {
    await api('/api/v1/locale', { body: { locale: locale === 'ar' ? 'en' : 'ar' } });
    router.refresh();
  }, [locale, router]);
  const logout = useCallback(async () => {
    await api('/api/v1/auth/logout', { body: {} });
    router.push('/login');
    router.refresh();
  }, [router]);

  const fresh = (age: number | null) => (age === null ? 'unknown' : age > info.freshness.staleHours ? 'stale' : 'ok');
  const freshTone = (s: string) => (s === 'ok' ? 'text-success' : s === 'stale' ? 'text-warning' : 'text-unknown');

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14.5rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[60] focus:bg-surface focus:px-3 focus:py-2 focus:rounded-control focus:shadow-float">
        {t('shell.skip')}
      </a>
      <aside className="hidden lg:flex flex-col bg-nav text-nav-ink sticky top-0 h-dvh px-2 pb-3 no-print">
        <Brand />
        <div className="mt-3 flex-1 overflow-auto scroll-quiet">
          <NavList items={items} />
        </div>
        <PresentLinks />
        {info.isDemo && <p className="mx-3 mt-3 text-meta leading-snug text-nav-muted">{t('shell.demoFootnote')}</p>}
      </aside>

      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 h-14 px-4 lg:px-6 bg-canvas/95 backdrop-blur-[2px] border-b border-border no-print">
          <button className="lg:hidden press grid place-items-center size-10 -ms-2 rounded-control hover:bg-surface-2" onClick={() => setDrawer(true)} aria-label={t('shell.openMenu')}>
            <MenuIcon className="size-5" aria-hidden />
          </button>
          <div className="min-w-0 flex items-center gap-3">
            <span className="lg:hidden text-section font-semibold text-ink truncate">{current ? t(`nav.${current.key}`) : ''}</span>
            <span className="hidden lg:inline text-dense text-ink-2 truncate">
              <span className="font-semibold text-ink">{info.site}</span>
              {info.shift && <span className="text-ink-3"> · {t('shell.shift', { range: info.shift })}</span>}
            </span>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <div className="hidden 2xl:flex items-center gap-3 me-1 text-meta text-ink-3 whitespace-nowrap" title={t('shell.freshnessHint')}>
              <span>
                ERP <span className={cx('font-semibold', freshTone(fresh(info.freshness.erpAgeH)))}>{info.freshness.erp ?? t('common.none')}</span>
              </span>
              <span>
                WMS <span className={cx('font-semibold', freshTone(fresh(info.freshness.wmsAgeH)))}>{info.freshness.wms ?? t('common.none')}</span>
              </span>
              <span className="flex items-center gap-1">
                <span className={cx('size-1.5 rounded-full', info.intel === 'ready' ? 'bg-success' : info.intel === 'degraded' ? 'bg-warning' : 'bg-unknown')} aria-hidden />
                {t(`shell.intel.${info.intel}`)}
              </span>
            </div>
            {info.isDemo && (
              <span className="hidden xl:inline-flex items-center whitespace-nowrap h-7 px-2.5 rounded-chip bg-sand text-[#5b4a22] text-meta font-semibold border border-[#e2d5b6]" title={t('shell.demoHint')}>
                {t('shell.demoLabel')}
              </span>
            )}
            {info.isDemo && (
              <span className="xl:hidden inline-flex items-center h-7 px-2 whitespace-nowrap shrink-0 rounded-chip bg-sand text-[#5b4a22] text-meta font-semibold border border-[#e2d5b6]" title={t('shell.demoLabel')}>
                {t('shell.demoShort')}
              </span>
            )}
            <button onClick={() => setCmd(true)} className="press hidden md:inline-flex items-center gap-2 h-9 px-3 rounded-control border border-border bg-surface text-dense text-ink-3 hover:border-border-strong" aria-label={t('cmd.title')}>
              <Search className="size-4" aria-hidden />
              <span>{t('cmd.short')}</span>
              <Kbd>⌘K</Kbd>
            </button>
            <button onClick={switchLocale} className="press inline-flex items-center gap-1.5 h-9 px-2.5 rounded-control text-dense font-semibold text-ink-2 hover:bg-surface-2" aria-label={t('shell.switchLanguage')}>
              <Languages className="size-4" aria-hidden />
              <span lang={locale === 'ar' ? 'en' : 'ar'}>{locale === 'ar' ? 'English' : 'العربية'}</span>
            </button>
            <Menu.Root>
              <Menu.Trigger className="press inline-flex items-center gap-2 h-9 ps-1.5 pe-2.5 rounded-control hover:bg-surface-2" aria-label={t('shell.account')}>
                <span className="grid place-items-center size-7 rounded-full bg-accent-soft text-accent-ink">
                  <UserRound className="size-4" aria-hidden />
                </span>
                <span className="hidden xl:block text-start leading-tight">
                  <span className="block text-dense font-semibold text-ink whitespace-nowrap">{info.userName}</span>
                  <span className="block text-meta text-ink-3 whitespace-nowrap">{t(`role.${info.role}`)}</span>
                </span>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Content align="end" sideOffset={6} className="pop z-50 min-w-56 rounded-panel border border-border bg-surface p-1 shadow-float">
                  <div className="px-3 py-2 text-meta text-ink-3">{t('shell.businessTime', { time: info.nowLabel })}</div>
                  {info.isDemo && (
                    <Menu.Item onSelect={() => router.push('/demo')} className="flex items-center gap-2 h-9 px-3 rounded-control text-body outline-none data-[highlighted]:bg-surface-2 cursor-pointer">
                      <UserRound className="size-4 text-ink-3" aria-hidden />
                      {t('shell.switchRole')}
                    </Menu.Item>
                  )}
                  <Menu.Item onSelect={logout} className="flex items-center gap-2 h-9 px-3 rounded-control text-body outline-none data-[highlighted]:bg-surface-2 cursor-pointer">
                    <LogOut className="size-4 text-ink-3" aria-hidden />
                    {t('shell.signOut')}
                  </Menu.Item>
                </Menu.Content>
              </Menu.Portal>
            </Menu.Root>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="flex-1 min-w-0 px-4 py-5 lg:px-6 lg:py-6 outline-none">
          <div key={path} className="route-in">{children}</div>
        </main>
        <BackToPresentation />
      </div>

      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-40 bg-ink/30 lg:hidden" />
          <Dialog.Content data-side="start" className="drawer fixed z-50 inset-y-0 start-0 w-[280px] bg-nav text-nav-ink px-2 pb-4 lg:hidden overflow-auto" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{t('shell.mainNav')}</Dialog.Title>
            <div className="flex items-center justify-between">
              <Brand />
              <Dialog.Close className="grid place-items-center size-10 rounded-control hover:bg-nav-hover" aria-label={t('common.close')}>
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </div>
            <div className="mt-3">
              <NavList items={items} onNavigate={() => setDrawer(false)} />
            </div>
            <div className="mt-5"><PresentLinks /></div>
            {info.isDemo && <p className="mx-3 mt-6 text-meta text-nav-muted">{t('shell.demoLabel')}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <CommandPalette items={items} open={cmd} setOpen={setCmd} />
    </div>
  );
}
