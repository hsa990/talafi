'use client';
import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Expand, FastForward, Gavel, Grid3x3, HelpCircle, Languages, Minimize, MonitorPlay, Pause, Play, RotateCcw, ScrollText, SquareArrowOutUpRight, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n/core';
import { SCENES, SCENE_START, TOTAL_BUDGET, fill, ui } from '@/lib/presentation/content';
import type { PresentationData } from '@/lib/server/services/presentation-data';
import replay from '@/lib/presentation/replay.json';
import { EASE, SceneContext, Stage, type SceneCtx } from './kit';
import { CloseScene, DriftScene, HookScene, TalafiScene } from './scenes-story';
import { LiveScene, SUBSTEP_SERVER, type WalkState, type WalkStep } from './scene-live';
import { RolloutScene, ValidationScene } from './scenes-evidence';

const KEY = 'talafi.presentation.v1';
const CHANNEL = 'talafi-presentation';
const WALK_ORDER: WalkStep[] = ['risk', 'plan', 'count', 'investigate', 'correct'];

export interface PresState {
  v: 1;
  scene: number;
  step: number;
  startedAt: number | null;
  pausedAt: number | null;
  pausedMs: number;
  sceneMs: number[];
  sceneSince: number | null;
  locale: Locale;
  instant: boolean;
  away: boolean;
  walk: WalkState;
}
const fresh = (locale: Locale): PresState => ({
  v: 1,
  scene: 0,
  step: 0,
  startedAt: null,
  pausedAt: null,
  pausedMs: 0,
  sceneMs: SCENES.map(() => 0),
  sceneSince: null,
  locale,
  instant: false,
  away: false,
  walk: { mode: 'live', results: {}, busy: null, error: null, capturedAt: null },
});

const C = {
  en: {
    next: 'Next', prev: 'Previous', pause: 'Pause timer', resume: 'Resume timer', start: 'Start timer', fullscreen: 'Full screen', exitFs: 'Exit full screen', lang: 'العربية', notes: 'Notes', presenter: 'Presenter view',
    product: 'Live product', judges: 'Judge evidence', help: 'Shortcuts', skip: 'Skip animations', skipOn: 'Animations skipped', restart: 'Restart', restartConfirm: 'Press R again to restart the presentation', scenes: 'Scenes', scene: 'Scene', close: 'Close',
    keys: [
      ['→  Space  PageDown', 'Next build or scene'], ['←  PageUp', 'Previous'], ['1 – 7', 'Go to scene'], ['Home / End', 'First / last scene'], ['F', 'Full screen'], ['P', 'Pause or resume the timer'], ['R  R', 'Restart'], ['L', 'Switch language (keeps your place)'],
      ['S', 'Skip animations'], ['N', 'Presenter notes'], ['V', 'Open presenter view'], ['G', 'Scene overview'], ['D', 'Open the live product'], ['J', 'Judge evidence'], ['M', 'Scene 4: live or recorded replay'], ['?', 'This help'],
    ],
    elapsed: 'Elapsed', budget: 'Scene budget', nextScene: 'Next', notesTitle: 'Speaker notes', paused: 'Paused', notStarted: 'Timer starts on your first advance', sceneError: 'This scene could not render. Press → to continue.',
    replayOn: 'Scene 4 shows the recorded replay', toReplay: 'Use recorded replay (M)', toLive: 'Run live (M)', liveOn: 'Scene 4 runs live on the demo tenant', away: 'Presentation paused here',
  },
  ar: {
    next: 'التالي', prev: 'السابق', pause: 'إيقاف المؤقت', resume: 'استئناف المؤقت', start: 'تشغيل المؤقت', fullscreen: 'ملء الشاشة', exitFs: 'الخروج من ملء الشاشة', lang: 'English', notes: 'الملاحظات', presenter: 'عرض المقدّم',
    product: 'المنتج المباشر', judges: 'أدلة التحكيم', help: 'الاختصارات', skip: 'تخطي الحركة', skipOn: 'تم تخطي الحركة', restart: 'إعادة البدء', restartConfirm: 'اضغط R مرة أخرى لإعادة العرض من البداية', scenes: 'المشاهد', scene: 'المشهد', close: 'إغلاق',
    keys: [
      ['→  Space  PageDown', 'الخطوة أو المشهد التالي'], ['←  PageUp', 'السابق'], ['1 – 7', 'الانتقال إلى مشهد'], ['Home / End', 'أول / آخر مشهد'], ['F', 'ملء الشاشة'], ['P', 'إيقاف المؤقت أو استئنافه'], ['R  R', 'إعادة البدء'], ['L', 'تبديل اللغة مع الحفاظ على الموضع'],
      ['S', 'تخطي الحركة'], ['N', 'ملاحظات المقدّم'], ['V', 'فتح عرض المقدّم'], ['G', 'نظرة عامة على المشاهد'], ['D', 'فتح المنتج المباشر'], ['J', 'أدلة التحكيم'], ['M', 'المشهد 4: مباشر أو تسجيل'], ['?', 'هذه المساعدة'],
    ],
    elapsed: 'المنقضي', budget: 'وقت المشهد', nextScene: 'التالي', notesTitle: 'ملاحظات المقدّم', paused: 'متوقف', notStarted: 'يبدأ المؤقت عند أول انتقال', sceneError: 'تعذّر عرض هذا المشهد. اضغط → للمتابعة.',
    replayOn: 'المشهد 4 يعرض النسخة المسجّلة', toReplay: 'استخدام التسجيل (M)', toLive: 'تشغيل مباشر (M)', liveOn: 'المشهد 4 يعمل مباشرة على المنشأة التجريبية', away: 'توقف العرض هنا',
  },
};

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
function elapsedOf(s: PresState, now: number) {
  if (!s.startedAt) return 0;
  return (s.pausedAt ?? now) - s.startedAt - s.pausedMs;
}
function sceneElapsed(s: PresState, now: number) {
  const base = s.sceneMs[s.scene] ?? 0;
  if (!s.startedAt || !s.sceneSince) return base;
  return base + ((s.pausedAt ?? now) - s.sceneSince);
}

class SceneBoundary extends Component<{ children: React.ReactNode; message: string; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  componentDidCatch(e: unknown) {
    console.error('[presentation] scene error', e);
  }
  render() {
    return this.state.failed ? <p className="absolute inset-0 grid place-items-center text-[30px] text-[var(--p-amber)]">{this.props.message}</p> : this.props.children;
  }
}

export function PresentationApp({ data, initialLocale, view }: { data: PresentationData; initialLocale: Locale; view: 'audience' | 'presenter' }) {
  const [s, setS] = useState<PresState>(() => fresh(initialLocale));
  const [hydrated, setHydrated] = useState(false);
  const [overlay, setOverlay] = useState<null | 'help' | 'grid'>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isFs, setIsFs] = useState(false);
  const [idle, setIdle] = useState(false);
  const chan = useRef<BroadcastChannel | null>(null);
  // Only the window the presenter is driving runs server steps; the other one mirrors the results.
  const navLocal = useRef(view === 'audience');
  const restartArm = useRef(0);
  const sRef = useRef(s);
  sRef.current = s;
  const reduced = useReducedMotion();
  const c = C[s.locale];

  /* persistence + cross-window sync */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as PresState;
        if (saved.v === 1) setS({ ...saved, away: false, walk: { ...saved.walk, busy: null } });
      }
    } catch {}
    setHydrated(true);
    if ('BroadcastChannel' in window) {
      chan.current = new BroadcastChannel(CHANNEL);
      chan.current.onmessage = (e) => {
        if (e.data?.type === 'state') {
          navLocal.current = false;
          setS(e.data.state as PresState);
        }
      };
    }
    return () => chan.current?.close();
  }, []);
  const commit = useCallback((next: PresState | ((p: PresState) => PresState), broadcast = true) => {
    setS((prev) => {
      const n = typeof next === 'function' ? next(prev) : next;
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {}
      if (broadcast) chan.current?.postMessage({ type: 'state', state: n });
      return n;
    });
  }, []);

  const flash = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout((flash as unknown as { t?: number }).t);
    (flash as unknown as { t?: number }).t = window.setTimeout(() => setToast(null), 2200);
  }, []);

  /* navigation: the clock starts on the first advance and keeps per-scene time */
  const go = useCallback(
    (scene: number, step: number) => {
      navLocal.current = true;
      commit((p) => {
        const now = Date.now();
        const sc = Math.max(0, Math.min(SCENES.length - 1, scene));
        const maxStep = SCENES[sc]!.steps - 1;
        const st = Math.max(0, Math.min(maxStep, step));
        const startedAt = p.startedAt ?? now;
        const sceneMs = [...p.sceneMs];
        let sceneSince = p.sceneSince ?? now;
        if (sc !== p.scene) {
          if (p.startedAt && !p.pausedAt) sceneMs[p.scene] = (sceneMs[p.scene] ?? 0) + (now - sceneSince);
          sceneSince = now;
        }
        return { ...p, scene: sc, step: st, startedAt, sceneMs, sceneSince };
      });
    },
    [commit],
  );
  const next = useCallback(() => {
    const p = sRef.current;
    if (p.step < SCENES[p.scene]!.steps - 1) go(p.scene, p.step + 1);
    else if (p.scene < SCENES.length - 1) go(p.scene + 1, 0);
  }, [go]);
  const prev = useCallback(() => {
    const p = sRef.current;
    if (p.step > 0) go(p.scene, p.step - 1);
    else if (p.scene > 0) go(p.scene - 1, SCENES[p.scene - 1]!.steps - 1);
  }, [go]);
  const togglePause = useCallback(() => {
    commit((p) => {
      const now = Date.now();
      if (!p.startedAt) return { ...p, startedAt: now, sceneSince: now };
      if (p.pausedAt) return { ...p, pausedAt: null, pausedMs: p.pausedMs + (now - p.pausedAt), sceneSince: (p.sceneSince ?? now) + (now - p.pausedAt) };
      return { ...p, pausedAt: now };
    });
  }, [commit]);
  const restart = useCallback(() => {
    commit((p) => ({ ...fresh(p.locale), walk: { ...p.walk, results: p.walk.mode === 'replay' ? p.walk.results : {}, busy: null, error: null } }));
  }, [commit]);
  const setLocale = useCallback(
    (l: Locale) => {
      commit((p) => ({ ...p, locale: l }));
      fetch('/api/v1/locale', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locale: l }) }).catch(() => {});
    },
    [commit],
  );

  /* Scene 04: live walkthrough on the demo tenant, or the labelled replay. Presenter-driven only. */
  const signedIn = useRef(false);
  const ensureSession = useCallback(async () => {
    if (signedIn.current) return;
    const st = await fetch('/api/v1/demo/walkthrough', { cache: 'no-store' });
    if (st.ok) {
      signedIn.current = true;
      return;
    }
    const r = await fetch('/api/v1/auth/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'INVENTORY_CONTROLLER', userKey: 'controller' }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message ?? `sign-in ${r.status}`);
    signedIn.current = true;
  }, []);
  const fetchUpTo = useCallback(
    async (target: WalkStep) => {
      const p = sRef.current;
      if (p.walk.busy) return;
      const need = WALK_ORDER.slice(0, WALK_ORDER.indexOf(target) + 1).filter((k) => !p.walk.results[k]);
      if (!need.length) return;
      if (p.walk.mode === 'replay') {
        const rec = replay as unknown as { capturedAt: string; results: Record<string, any> };
        commit((q) => ({ ...q, walk: { ...q.walk, results: { ...q.walk.results, ...Object.fromEntries(need.map((k) => [k, rec.results[k]])) }, capturedAt: rec.capturedAt, error: null } }));
        return;
      }
      try {
        await ensureSession();
        for (const step of need) {
          commit((q) => ({ ...q, walk: { ...q.walk, busy: step, error: null } }));
          const ctl = new AbortController();
          const to = window.setTimeout(() => ctl.abort(), 8000);
          const r = await fetch('/api/v1/demo/walkthrough', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ step }), signal: ctl.signal });
          window.clearTimeout(to);
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.message ?? `HTTP ${r.status}`);
          commit((q) => ({ ...q, walk: { ...q.walk, busy: null, results: { ...q.walk.results, [step]: j.result } } }));
        }
      } catch (e) {
        commit((q) => ({ ...q, walk: { ...q.walk, busy: null, error: e instanceof Error ? (e.name === 'AbortError' ? 'Timed out after 8 s' : e.message) : String(e) } }));
      }
    },
    [commit, ensureSession],
  );
  // When the presenter lands on a Scene 04 build, make sure its server step has run.
  useEffect(() => {
    if (!hydrated || !navLocal.current) return;
    if (SCENES[s.scene]!.id !== 'live') return;
    const need = SUBSTEP_SERVER[s.step]!;
    if (!s.walk.results[need] && !s.walk.busy && !s.walk.error) void fetchUpTo(need);
  }, [hydrated, s.scene, s.step, s.walk.results, s.walk.busy, s.walk.error, fetchUpTo, view]);
  const toggleWalkMode = useCallback(() => {
    commit((p) => ({ ...p, walk: { mode: p.walk.mode === 'live' ? 'replay' : 'live', results: {}, busy: null, error: null, capturedAt: null } }));
    flash(sRef.current.walk.mode === 'live' ? C[sRef.current.locale].replayOn : C[sRef.current.locale].liveOn);
  }, [commit, flash]);

  /* leaving for the product or the judges keeps the clock and the place */
  const leave = useCallback(
    async (href: string) => {
      commit((p) => ({ ...p, away: true }));
      if (href !== '/judges') {
        try {
          await ensureSession();
        } catch {}
      }
      window.location.href = href;
    },
    [commit, ensureSession],
  );
  const productHref = useMemo(() => {
    const id = SCENES[s.scene]!.id;
    if (id === 'live' && s.walk.results.investigate?.caseId && s.walk.mode === 'live') return `/exceptions/${s.walk.results.investigate.caseId}`;
    if (id === 'live') return '/priority';
    if (id === 'rollout') return '/reconciliation';
    if (id === 'validation') return '/lab';
    return '/control-tower';
  }, [s.scene, s.walk]);

  const toggleFs = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const f = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const openPresenter = useCallback(() => {
    window.open('/presentation?view=presenter', 'talafi-presenter', 'width=1400,height=860');
  }, []);

  /* keyboard: clicker-compatible (→ / PageDown / Space advance in both languages) */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (overlay && k === 'Escape') return setOverlay(null);
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) {
        e.preventDefault();
        if (overlay === 'grid') return;
        return next();
      }
      if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) {
        e.preventDefault();
        return prev();
      }
      if (/^[1-7]$/.test(k)) return go(Number(k) - 1, 0);
      if (k === 'Home') return go(0, 0);
      if (k === 'End') return go(SCENES.length - 1, 0);
      const l = k.toLowerCase();
      if (l === 'f') return toggleFs();
      if (l === 'p') return togglePause();
      if (l === 'l') return setLocale(sRef.current.locale === 'en' ? 'ar' : 'en');
      if (l === 's') {
        commit((p) => ({ ...p, instant: !p.instant }));
        return flash(!sRef.current.instant ? C[sRef.current.locale].skipOn : C[sRef.current.locale].skip);
      }
      if (l === 'n') return setNotesOpen((v) => !v);
      if (l === 'v') return openPresenter();
      if (l === 'g') return setOverlay((o) => (o === 'grid' ? null : 'grid'));
      if (l === 'd') return void leave(productHref);
      if (l === 'j') return void leave('/judges');
      if (l === 'm') return toggleWalkMode();
      if (k === '?') return setOverlay((o) => (o === 'help' ? null : 'help'));
      if (l === 'r') {
        if (Date.now() - restartArm.current < 2500) {
          restartArm.current = 0;
          restart();
        } else {
          restartArm.current = Date.now();
          flash(C[sRef.current.locale].restartConfirm);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, go, toggleFs, togglePause, setLocale, commit, flash, openPresenter, leave, productHref, toggleWalkMode, restart, overlay]);

  /* controls hide after a still mouse (audience only) */
  useEffect(() => {
    if (view === 'presenter') return;
    let t = window.setTimeout(() => setIdle(true), 2600);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 2600);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('touchstart', wake);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('touchstart', wake);
    };
  }, [view]);

  const rtl = s.locale === 'ar';
  const ctx: SceneCtx = { locale: s.locale, rtl, instant: s.instant || !!reduced, dir: rtl ? -1 : 1 };
  const notes = useNotes(s, data);
  const scene = SCENES[s.scene]!;

  const sceneView = (
    <SceneBoundary message={c.sceneError} resetKey={`${s.scene}`}>
      <SceneSwitch s={s} data={data} onJudges={() => void leave('/judges')} />
    </SceneBoundary>
  );

  return (
    <SceneContext.Provider value={ctx}>
      <MotionConfig reducedMotion="user" transition={s.instant ? { duration: 0 } : undefined}>
        <div className={`pres-root fixed inset-0 ${idle && view === 'audience' ? 'cursor-none' : ''}`} lang={s.locale} dir={rtl ? 'rtl' : 'ltr'} data-view={view}>
          {view === 'audience' ? (
            <>
              <Stage className="absolute inset-0" label={`${c.scene} ${s.scene + 1}: ${scene.title[s.locale]}`}>
                <AnimatePresence initial={false} custom={ctx.dir}>
                  <motion.div
                    key={s.scene}
                    className="absolute inset-0"
                    initial={s.instant || reduced ? { opacity: 0 } : { opacity: 0, x: 70 * ctx.dir }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={s.instant || reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: -50 * ctx.dir, transition: { duration: 0.32, ease: EASE } }}
                    transition={{ duration: s.instant ? 0 : 0.55, ease: EASE }}
                  >
                    {sceneView}
                  </motion.div>
                </AnimatePresence>
                <ProgressRail s={s} />
              </Stage>
              <ControlBar s={s} c={c} hidden={idle && !overlay && !notesOpen} isFs={isFs} onPrev={prev} onNext={next} onPause={togglePause} onFs={toggleFs} onLang={() => setLocale(rtl ? 'en' : 'ar')} onNotes={() => setNotesOpen((v) => !v)} onPresenter={openPresenter} onProduct={() => void leave(productHref)} onJudges={() => void leave('/judges')} onHelp={() => setOverlay('help')} onGrid={() => setOverlay('grid')} onSkip={() => commit((p) => ({ ...p, instant: !p.instant }))} />
              <AnimatePresence>
                {notesOpen && (
                  <motion.aside initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 bottom-[84px] w-[min(980px,92vw)] max-h-[40vh] overflow-auto rounded-[14px] bg-[#071714]/95 border border-[var(--p-line)] p-6 text-[17px] leading-relaxed text-[var(--p-ink2)]">
                    <p className="text-[13px] font-bold text-[var(--p-jade-bright)] mb-2">{c.notesTitle} · {scene.title[s.locale]}</p>
                    {notes}
                  </motion.aside>
                )}
              </AnimatePresence>
            </>
          ) : (
            <PresenterView s={s} c={c} notes={notes} sceneView={sceneView} onPrev={prev} onNext={next} onPause={togglePause} onGo={go} onLang={() => setLocale(rtl ? 'en' : 'ar')} onMode={toggleWalkMode} onRestart={restart} />
          )}
          {overlay && <Overlay kind={overlay} s={s} c={c} onClose={() => setOverlay(null)} onGo={(i) => (go(i, 0), setOverlay(null))} />}
          <AnimatePresence>
            {toast && (
              <motion.div role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="absolute top-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 rounded-full bg-[var(--p-sand)] text-[#0B201D] px-5 h-11 flex items-center text-[15px] font-semibold z-50">
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </SceneContext.Provider>
  );
}

function SceneSwitch({ s, data, onJudges }: { s: PresState; data: PresentationData; onJudges: () => void }) {
  switch (SCENES[s.scene]!.id) {
    case 'hook':
      return <HookScene step={s.step} />;
    case 'drift':
      return <DriftScene step={s.step} />;
    case 'talafi':
      return <TalafiScene step={s.step} />;
    case 'live':
      return <LiveScene step={s.step} walk={s.walk} />;
    case 'validation':
      return <ValidationScene step={s.step} data={data} />;
    case 'rollout':
      return <RolloutScene step={s.step} data={data} />;
    case 'close':
      return <CloseScene step={s.step} onJudges={onJudges} />;
  }
}

/** Speaker notes with figures filled from the walkthrough and the saved run (never typed by hand). */
function useNotes(s: PresState, data: PresentationData) {
  const sc = SCENES[s.scene]!;
  const r = s.walk.results;
  const lab = data.lab;
  const params: Record<string, string | number | null | undefined> = {
    sku: r.risk?.sku?.code ?? 'SKU-70022',
    erp: r.risk?.records?.erp,
    rank: r.risk?.prediction?.rank,
    of: r.risk?.prediction?.of,
    days: r.risk?.prediction?.drivers?.find((d: any) => d.feature === 'days_since_last_count') ? Math.round(r.risk.prediction.drivers.find((d: any) => d.feature === 'days_since_last_count').value) : undefined,
    lines: r.risk?.lines?.length,
    demand: r.risk?.lines?.reduce((a: number, l: any) => a + l.qty, 0),
    budget: sc.id === 'validation' ? lab?.budgetMinsPerDay : r.plan?.budgetMins,
    workers: r.plan?.workers?.length,
    covered: r.plan?.coveredLines,
    total: r.plan?.totalLines,
    baseline: r.plan?.baseline?.coveredLines,
    operator: s.locale === 'ar' ? r.count?.operator?.nameAr : r.count?.operator?.name,
    observed: r.count?.observed,
    ready: r.correct?.outcome?.ready,
    short: r.correct?.decisions?.[0]?.orderNo,
    shortUnits: r.correct?.outcome?.shortUnits,
    seeds: lab?.seeds,
    random: lab?.policies.RANDOM.shortLines?.toFixed(2),
    abc: lab?.policies.ABC.shortLines?.toFixed(2),
    rules: lab?.policies.DETERMINISTIC.shortLines?.toFixed(2),
    ml: lab?.policies.ML_ENHANCED.shortLines?.toFixed(2),
  };
  return fill(sc.notes[s.locale], params);
}

function ProgressRail({ s }: { s: PresState }) {
  return (
    <div className="absolute start-0 end-0 bottom-0 h-[4px] flex gap-[3px] px-0" aria-hidden>
      {SCENES.map((sc, i) => (
        <div key={sc.id} className="h-full bg-[var(--p-ink)]/10 overflow-hidden" style={{ flex: sc.budget }}>
          <motion.div className="h-full bg-[var(--p-jade)] origin-left rtl:origin-right" initial={false} animate={{ scaleX: i < s.scene ? 1 : i === s.scene ? (s.step + 1) / sc.steps : 0 }} transition={{ duration: 0.35, ease: EASE }} />
        </div>
      ))}
    </div>
  );
}

function useNow(ms = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

function Clock({ s, big = false }: { s: PresState; big?: boolean }) {
  const now = useNow();
  const total = elapsedOf(s, now);
  const sceneMs = sceneElapsed(s, now);
  const budget = SCENES[s.scene]!.budget * 1000;
  const ratio = sceneMs / budget;
  const tone = ratio > 1 ? 'var(--p-danger)' : ratio > 0.8 ? 'var(--p-amber)' : 'var(--p-jade-bright)';
  const pace = total - (SCENE_START[s.scene]! * 1000 + Math.min(sceneMs, budget));
  return (
    <div className={`flex items-center ${big ? 'gap-8' : 'gap-4'}`}>
      <span className={`num font-bold whitespace-nowrap ${big ? 'text-[56px] leading-none' : 'text-[15px]'} ${s.pausedAt ? 'opacity-50' : ''}`} dir="ltr">
        {mmss(total)}
        <span className="text-[var(--p-ink3)] font-semibold"> / {mmss(TOTAL_BUDGET * 1000)}</span>
      </span>
      <span className={`flex items-center gap-2 ${big ? 'text-[20px]' : 'text-[13px]'}`}>
        <span className={`relative ${big ? 'w-[180px] h-[8px]' : 'w-[72px] h-[5px]'} rounded-full bg-[var(--p-ink)]/12 overflow-hidden`}>
          <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: tone }} />
        </span>
        <span className="num whitespace-nowrap" dir="ltr" style={{ color: tone }}>
          {mmss(sceneMs)}/{mmss(budget)}
        </span>
        {big && s.startedAt && (
          <span className="num text-[var(--p-ink3)]" dir="ltr">
            {pace > 0 ? '+' : '−'}
            {mmss(Math.abs(pace))}
          </span>
        )}
      </span>
    </div>
  );
}

function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`pres-btn grid place-items-center size-10 rounded-[10px] ${active ? 'bg-[var(--p-ink)]/14 text-[var(--p-ink)]' : 'text-[var(--p-ink2)] hover:text-[var(--p-ink)] hover:bg-[var(--p-ink)]/8'}`}>
      {children}
    </button>
  );
}

function ControlBar(props: { s: PresState; c: (typeof C)['en']; hidden: boolean; isFs: boolean; onPrev: () => void; onNext: () => void; onPause: () => void; onFs: () => void; onLang: () => void; onNotes: () => void; onPresenter: () => void; onProduct: () => void; onJudges: () => void; onHelp: () => void; onGrid: () => void; onSkip: () => void }) {
  const { s, c, hidden } = props;
  const rtl = s.locale === 'ar';
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  return (
    <motion.nav
      aria-label="Presentation controls"
      initial={false}
      animate={{ opacity: hidden ? 0 : 1, y: hidden ? 12 : 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="absolute bottom-4 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 flex items-center gap-1 rounded-[14px] bg-[#071714]/92 border border-[var(--p-line)] px-2 h-14 z-40"
      style={{ pointerEvents: hidden ? 'none' : 'auto' }}
    >
      <IconBtn label={c.prev} onClick={props.onPrev}><Prev className="size-5" /></IconBtn>
      <span className="px-2 text-[14px] font-semibold num text-[var(--p-ink2)] min-w-[64px] text-center" dir="ltr">{s.scene + 1}.{s.step + 1} / 7</span>
      <IconBtn label={c.next} onClick={props.onNext}><Next className="size-5" /></IconBtn>
      <span className="mx-2 h-6 w-px bg-[var(--p-line)]" />
      <div className="px-2"><Clock s={s} /></div>
      <IconBtn label={!s.startedAt ? c.start : s.pausedAt ? c.resume : c.pause} onClick={props.onPause}>{s.pausedAt || !s.startedAt ? <Play className="size-[18px]" /> : <Pause className="size-[18px]" />}</IconBtn>
      <span className="mx-2 h-6 w-px bg-[var(--p-line)]" />
      <IconBtn label={c.scenes} onClick={props.onGrid}><Grid3x3 className="size-[18px]" /></IconBtn>
      <IconBtn label={c.notes} onClick={props.onNotes}><ScrollText className="size-[18px]" /></IconBtn>
      <IconBtn label={c.skip} onClick={props.onSkip} active={s.instant}><FastForward className="size-[18px]" /></IconBtn>
      <IconBtn label={c.lang} onClick={props.onLang}><Languages className="size-[18px]" /></IconBtn>
      <IconBtn label={c.presenter} onClick={props.onPresenter}><MonitorPlay className="size-[18px]" /></IconBtn>
      <IconBtn label={c.product} onClick={props.onProduct}><SquareArrowOutUpRight className="size-[18px]" /></IconBtn>
      <IconBtn label={c.judges} onClick={props.onJudges}><Gavel className="size-[18px]" /></IconBtn>
      <IconBtn label={props.isFs ? c.exitFs : c.fullscreen} onClick={props.onFs}>{props.isFs ? <Minimize className="size-[18px]" /> : <Expand className="size-[18px]" />}</IconBtn>
      <IconBtn label={c.help} onClick={props.onHelp}><HelpCircle className="size-[18px]" /></IconBtn>
    </motion.nav>
  );
}

function PresenterView(props: { s: PresState; c: (typeof C)['en']; notes: string; sceneView: React.ReactNode; onPrev: () => void; onNext: () => void; onPause: () => void; onGo: (sc: number, st: number) => void; onLang: () => void; onMode: () => void; onRestart: () => void }) {
  const { s, c, notes } = props;
  const sc = SCENES[s.scene]!;
  const nx = SCENES[s.scene + 1];
  const rtl = s.locale === 'ar';
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  return (
    <div className="absolute inset-0 grid grid-cols-[1.35fr_1fr] gap-5 p-5 text-[var(--p-ink)]">
      <div className="flex flex-col gap-4 min-h-0">
        <Stage className="flex-1 rounded-[12px] bg-[var(--p-bg)] border border-[var(--p-line)]" label={sc.title[s.locale]}>
          {props.sceneView}
        </Stage>
        <div className="flex items-center gap-3">
          <button className="pres-btn h-12 px-5 rounded-[10px] bg-[var(--p-surface)] flex items-center gap-2 font-semibold" onClick={props.onPrev}><Prev className="size-5" />{c.prev}</button>
          <button className="pres-btn h-12 px-6 rounded-[10px] bg-[var(--p-jade)] text-[#0B201D] flex items-center gap-2 font-bold" onClick={props.onNext}>{c.next}<Next className="size-5" /></button>
          <span className="ms-2 text-[15px] text-[var(--p-ink2)] num" dir="ltr">{s.scene + 1}.{s.step + 1}</span>
          <div className="ms-auto flex items-center gap-2">
            <button className="pres-btn h-10 px-4 rounded-[10px] border border-[var(--p-line)] text-[14px] font-semibold" onClick={props.onMode}>{s.walk.mode === 'live' ? c.toReplay : c.toLive}</button>
            <button className="pres-btn h-10 px-4 rounded-[10px] border border-[var(--p-line)] text-[14px] font-semibold flex items-center gap-2" onClick={props.onLang}><Languages className="size-4" />{c.lang}</button>
            <button className="pres-btn h-10 px-4 rounded-[10px] border border-[var(--p-line)] text-[14px] font-semibold flex items-center gap-2" onClick={props.onRestart}><RotateCcw className="size-4" />{c.restart}</button>
          </div>
        </div>
      </div>
      <aside className="flex flex-col gap-4 min-h-0">
        <div className="rounded-[12px] bg-[var(--p-surface)] p-5">
          <div className="flex items-center justify-between">
            <p className="text-[14px] text-[var(--p-ink3)]">{c.elapsed}</p>
            <button className="pres-btn h-9 px-3 rounded-[8px] border border-[var(--p-line)] flex items-center gap-2 text-[14px] font-semibold" onClick={props.onPause}>{s.pausedAt || !s.startedAt ? <Play className="size-4" /> : <Pause className="size-4" />}{!s.startedAt ? c.start : s.pausedAt ? c.resume : c.pause}</button>
          </div>
          <div className="mt-3"><Clock s={s} big /></div>
          {!s.startedAt && <p className="mt-2 text-[14px] text-[var(--p-ink3)]">{c.notStarted}</p>}
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {SCENES.map((x, i) => (
            <li key={x.id}>
              <button onClick={() => props.onGo(i, 0)} className={`pres-btn w-full rounded-[8px] px-2 py-2 text-start ${i === s.scene ? 'bg-[var(--p-jade)] text-[#0B201D]' : 'bg-[var(--p-surface)] text-[var(--p-ink2)]'}`}>
                <span className="block text-[13px] font-bold num">{i + 1}</span>
                <span className="block text-[11px] num opacity-80" dir="ltr">{x.budget}s</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex-1 min-h-0 overflow-auto rounded-[12px] bg-[var(--p-surface)] p-5">
          <p className="text-[13px] font-bold text-[var(--p-jade-bright)]">{c.notesTitle} · {sc.title[s.locale]}</p>
          <p className="mt-3 text-[21px] leading-[1.6]">{notes}</p>
        </div>
        {nx && (
          <p className="text-[15px] text-[var(--p-ink3)]">
            {c.nextScene}: <span className="text-[var(--p-ink)] font-semibold">{nx.title[s.locale]}</span>
          </p>
        )}
      </aside>
    </div>
  );
}

function Overlay({ kind, s, c, onClose, onGo }: { kind: 'help' | 'grid'; s: PresState; c: (typeof C)['en']; onClose: () => void; onGo: (i: number) => void }) {
  return (
    <div className="absolute inset-0 z-50 bg-[#050f0d]/85 grid place-items-center p-8" role="dialog" aria-modal="true" aria-label={kind === 'help' ? c.help : c.scenes} onClick={onClose}>
      <div className="w-[min(1040px,94vw)] max-h-[88vh] overflow-auto rounded-[16px] bg-[var(--p-surface)] border border-[var(--p-line)] p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-[22px] font-bold">{kind === 'help' ? c.help : c.scenes}</p>
          <button className="pres-btn grid place-items-center size-10 rounded-[10px] hover:bg-[var(--p-ink)]/8" onClick={onClose} aria-label={c.close} autoFocus><X className="size-5" /></button>
        </div>
        {kind === 'help' ? (
          <dl className="mt-5 grid grid-cols-2 gap-x-10 gap-y-3">
            {c.keys.map(([k, d]) => (
              <div key={k} className="flex items-center justify-between gap-4 border-b border-[var(--p-line)] pb-2">
                <dt className="text-[16px] text-[var(--p-ink2)]">{d}</dt>
                <dd><kbd className="num text-[14px] font-semibold rounded-[6px] bg-[var(--p-bg)] px-2 py-1" dir="ltr">{k}</kbd></dd>
              </div>
            ))}
          </dl>
        ) : (
          <ol className="mt-5 grid grid-cols-4 gap-4">
            {SCENES.map((x, i) => (
              <li key={x.id}>
                <button onClick={() => onGo(i)} className={`pres-btn w-full text-start rounded-[12px] p-4 border ${i === s.scene ? 'border-[var(--p-jade-bright)] bg-[var(--p-jade)]/12' : 'border-[var(--p-line)] hover:bg-[var(--p-ink)]/6'}`}>
                  <span className="text-[14px] text-[var(--p-ink3)] num">{i + 1} · {x.budget}s</span>
                  <span className="block text-[18px] font-bold mt-1">{x.title[s.locale]}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
