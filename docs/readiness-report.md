# TALAFI readiness report (2026-12-12)

The upgrade builds on the existing application. No service, model, database record or security control was replaced. All data is synthetic. Nothing in this batch has been committed, pushed or deployed: the live site (talafi-demo.netlify.app) still serves commit `96331b3`.

## What changed

| Area | Result |
| --- | --- |
| Presentation Mode `/presentation` | Seven presenter-controlled scenes, 290 s of budgets (20, 35, 40, 75, 45, 45, 30). It never advances on its own. Presenter view, notes, a timer per scene, EN/AR switch that keeps your place, reduced-motion and skip, a jump to the product and back, and an offline replay. Scene 4 runs the real walkthrough API on the demo tenant only |
| Judge Evidence Mode `/judges` | 15 Q&A entries plus evidence topics with the tags implemented, simulated, external and awaiting validation. Local search answers in well under a second |
| Copilot `/copilot` | Six read-only, tenant-scoped tools. Evidence mode is the default (no LLM). The Claude path (`claude-opus-5-5`) runs only with a server-side key and is **not configured**. No paid calls were made; tests use a mocked SDK |
| Damage and returns `/returns` | Supervisor queue, held units, unsafe count and decided history. A decision never changes stock. Controllers and managers see it read-only |
| Exceptions | Open cases grouped by likely root cause, as a clickable filter |
| Shell and motion | Links to Presentation and Judges in the sidebar, drawer and command palette. A back-to-presentation pill (or B) returns to the same scene. One 200 ms route transition. Value bars grow once from the logical start edge |
| Presentation motion | Every build is now within 350–650 ms (four animations ran 800–1400 ms before) |
| Accessibility fix | The Judge evidence list nested buttons inside listbox options (axe: nested-interactive). It is now a plain list with `aria-current` |
| Mobile fix | The Judge evidence header overflowed by 36 px at 390 px wide; labels collapse to icons with screen-reader text |
| Lint | Four React purity errors in the new code fixed (impure timing during render, setState in an effect) |
| Decks | `presentation/TALAFI-pitch-EN/AR.pptx` and PDF rebuilt as 7 scene slides plus 15 backup slides, with notes and timings. Screenshots refreshed from the current build. Scripts, demo script, judge Q&A and evidence map updated to the new slide numbers |
| Docs | DESIGN.md (presentation surfaces, motion), CLAUDE.md (visual standards), docs/status.md (new rows) |

## Verification (all run on 2026-12-12, this machine)

| Check | Result |
| --- | --- |
| TypeScript strict | Pass |
| ESLint | 0 errors; 2 warnings, both intentional full-page navigations into and out of Presentation Mode |
| Unit and integration (vitest) | 70 / 70 |
| Python (pytest) | 13 / 13 |
| Browser (Playwright, full suite) | 78 / 78, including axe WCAG 2 A/AA on 18 screens in EN and AR, and the five-viewport sweep |
| Viewports | 1920×1080, 1440×900, 1280×720, 820×1180, 390×844, EN and AR: no horizontal overflow on Presentation, Judges, Control Tower, Exceptions, Copilot, Returns, Field. Screenshots inspected |
| Production build | `next build` compiles every route |
| Decks | Both pass the pptx validator, export to PDF with embedded fonts, and every slide was rendered and inspected (EN and AR) |
| Figures | Every figure in the new deck copy checked against `PRESENTATION_FACTS.md`, `docs/evaluation.md`, `artifacts/lab/saved-run-v1.json` or the captured replay |
| Demo tenant | Reset at the end (`npm run demo:reset`) |

## Rehearsal timing

Read-aloud estimate from the scene notes, at 150 words a minute in English and 120 in Arabic:

| Scene | Budget | English | Arabic |
| --- | --- | --- | --- |
| 1 Hook | 20 s | 21 s | 22 s |
| 2 Drift | 35 s | 35 s | 39 s |
| 3 TALAFI | 40 s | 34 s | 37 s |
| 4 Live | 75 s | 60 s + clicks | 64 s + clicks |
| 5 Validation | 45 s | 38 s | 43 s |
| 6 Rollout and safety | 45 s | 36 s | 42 s |
| 7 Close | 30 s | 18 s | 20 s |
| **Total** | **290 s** | **242 s** | **265 s** |

Both languages fit inside 290 s, leaving room for the scene 4 clicks. Arabic scene 2 runs about 4 s over its budget at a moderate pace; the slack in scenes 3 and 7 covers it, and the presenter timer turns amber at 80 %. The five live API steps took 45 to 138 ms each when the replay was captured. This is an estimate, not a timed human rehearsal.

## Skills

- **Used:** impeccable, emil-design-eng, frontend-design, design-taste-frontend (only its rules that apply to an Operate-mode tool), pptx, pdf, claude-api.
- **On disk, not used in this batch:** review-animations.
- **Missing:** none.

## Not verified, or still open

- The Claude copilot path has not run against the real API. That needs an approved key and budget.
- The decks were rendered with LibreOffice using the bundled fonts, not opened in PowerPoint. Install the fonts in `presentation/fonts/` before presenting from PowerPoint.
- Performance was not re-measured after this batch. The 262 KB and 13–60 ms figures in the deck date from 2026-12-11.
- The 41 security probes were not re-run. The new routes are covered by the E2E role and same-origin tests instead.
- Netlify still serves the previous version until this batch is committed and deployed.
- Earlier known issues in `docs/status.md` still apply (demo clock drift, the `npm audit` findings in dev tooling).
- `presentation/~$TALAFI-pitch-EN.pptx` is a PowerPoint lock file. Close PowerPoint and do not commit it.

## Before going on stage

```bash
npm run demo:check
```

```bash
npm run demo:reset
```

Then open `/presentation`, press F, and press V on the second screen. If anything fails in scene 4, press M for the recorded replay. The full stage notes are in `presentation/DEMO-SCRIPT.md`.
