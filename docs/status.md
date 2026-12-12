# TALAFI — status (implemented vs tested vs simulated vs unavailable)

Last verified: 2026-12-12 on macOS arm64 (8 GB RAM), Node 26, Python 3.9.6, PostgreSQL 17 (embedded). All data is synthetic.

Legend: **Done** = built and exercised end to end · **Tested** = covered by automated tests (see `docs/test-report.md`) · **Simulated** = works against a simulated stand-in, labelled in the UI · **Not built** = absent, stated here so nobody assumes otherwise.

## P0 workflow

| Step | Status | Evidence |
|---|---|---|
| Import (ERP, WMS, events, orders, counts, monthly metrics) with preview, row errors, rejected-row CSV, duplicate detection by checksum | Done, Tested | integration: duplicate batch; E2E page checks; templates in `docs/templates/` |
| Reconcile (full outer join, status mapping, posting grace, overdue, suspected duplicate, missing either side, non-comparable never zero) | Done, Tested | unit `recon.test.ts` (9), integration scenario E |
| Map order exposure (allocations used once, earliest pick first; confirmed short vs possible exposure vs unknown vs verified ready) | Done, Tested | unit `exposure.test.ts` (6), integration scenarios A, G |
| Predict (trained logistic regression, calibrated, persisted predictions, drivers from the model's own coefficients) | Done, Tested | `docs/model-card.md`; pytest (11); `/predict` |
| Optimize (OR-Tools CP-SAT in Python; TypeScript exact/greedy fallback when Python is down) | Done, Tested | unit `planner.test.ts` (8), integration scenario C, solver status shown in UI |
| Safe assignment (supervisor approval, proposer cannot approve, safety classes, reach-truck qualification, approved access windows) | Done, Tested | integration plan approval; E2E self-approval |
| Blind count (no expected quantity in UI or API, safety pre-checks, idempotency key, defer for safety) | Done, Tested | integration scenario B; E2E leak checks on API and HTML |
| Investigate (case state machine, deterministic hypotheses with evidence strength, timeline) | Done, Tested | unit `case-machine.test.ts` (8) |
| Approve (segregation: drafter cannot approve, DB check constraint as backstop; admin cannot approve) | Done, Tested | integration + E2E `SELF_APPROVAL_FORBIDDEN` |
| Source acknowledge | **Simulated** | No live ERP/WMS write. Correction instructions export as CSV; a demo-only "Simulate source acknowledgment" button stands in for the owner's reimport and is labelled *Simulated* everywhere it appears |
| Reverify (only after a later source snapshot agrees) | Done, Tested | integration scenario A |
| Report (KPIs with method and n, monthly oversold by cause certainty, case ageing, CSV) | Done | `/insights`, `/api/v1/insights/monthly` |
| Compare policies (saved 20-seed experiment, paired CIs, budget sensitivity, small live run) | Done, Tested | `docs/evaluation.md`; E2E `lab.spec.ts` |

Order decisions (hold, reallocate with verified stock, client decision) and dispatch outcomes are tracked separately from inventory resolution (scenario D test).

Damage and returns: reported by operators, quarantined or pending inspection, disposed by a supervisor who did not raise the report (scenario H test). No automatic release to sellable. Own page `/returns` (2026-12-12): queue, held units, unsafe count, decided history; controllers and managers see it read-only.
Exceptions page groups open cases by likely root cause (clickable filter, 2026-12-12).

Aligned with FLOW's full Challenge 3 brief (2026-12-12): two new deterministic hypotheses, *receiving discrepancy* (a receipt at a mismatched location whose quantity equals the gap) and *return not booked* (an unacknowledged floor return report), so the seven checks cover all six of the brief's root-cause categories; each hypothesis maps to one category (`FLOW_CATEGORY`, unit `hypotheses.test.ts` (6)). Presentation Mode, the decks and the judge Q&A now open on the brief's A-1187 case (ERP 120, WMS 64, shelf 18; 22 short) and show FLOW's four KPI targets as targets, not results. The brief's monthly tables are cited in the decks and Q&A only and are not loaded as seed data.

## Platform

| Item | Status |
|---|---|
| Server sessions (HttpOnly, SameSite=Lax), Argon2id passwords, login rate limit, same-origin check on every mutation | Done, Tested (E2E CSRF, forged cookie) |
| Tenant scoping from the session on every read and write | Done, Tested (integration tenant isolation) |
| Append-only audit (DB trigger rejects UPDATE/DELETE; demo reset is the single, session-flagged exception) | Done, Tested |
| Error shape `{code,message,fieldErrors,requestId}` | Done, Tested |
| English and Arabic (RTL), every page | Done, Tested (E2E renders all 13 app routes, `/presentation` and `/judges`, plus sign-in, case detail and the blind-count screen, in both languages with no raw keys) |
| Accessibility: axe WCAG 2 A/AA, no serious or critical violations on 18 screens × 2 locales | Tested (2026-12-12) |
| Responsive sweep: 1920×1080, 1440×900, 1280×720, 820×1180, 390×844, EN and AR, no horizontal overflow on 7 key surfaces | Tested (`tests/e2e/viewports.spec.ts`) |
| Mobile-first field app | Done (screenshots at 390 px) |
| `npm run setup`, `npm run dev`, `npm run demo:reset` | Done, run on this machine |
| Production build (`next build`), strict typecheck, ESLint | Pass |
| Docker Compose (`infra/`) | **Written, not run.** No Docker on the build machine |

## P1 / P2

| Item | Status |
|---|---|
| Presentation Mode | **Built (2026-12-12).** `/presentation` (public; every figure synthetic and persisted). Seven scenes, 290 s budgets (20/35/40/75/45/45/30). Presenter-controlled builds, never auto-advances (E2E). Keys: →/Space/PageDown, ←, 1–7, F fullscreen, P pause, L language (keeps scene and step, E2E), S skip motion, N notes, V presenter view (`?view=presenter`, notes, timer, next scene), G grid, D product, J judges, M live/replay, ?, R R restart. Scene 4 runs the real walkthrough API on the demo tenant (`/api/v1/demo/walkthrough`, demo sessions and three roles only, E2E); offline replay from `lib/presentation/replay.json` (captured 2026-12-11 21:15 UTC). State is local to the browser; the back pill in the app returns to the same scene |
| Judge Evidence Mode | **Built (2026-12-12).** `/judges` (public). 15 Q&A entries plus evidence topics, tags implemented / simulated / external / awaiting validation, EN/AR. Local search answers well under 3 s (E2E) and shows its own match time |
| Pitch decks | **Rebuilt (2026-12-12), v3:** `presentation/TALAFI_Pitch_EN/AR.pptx` + print PDFs, 7 pitch slides (290 s) and an end slide with the logo and a demo QR code; no backup slides. Generated from `presentation/build-v3/`; presenter scripts and judge Q&A in EN and AR. Validated with the OOXML validator and rendered to check. Morph on slides 1 to 3 not yet checked in PowerPoint |
| TALAFI Copilot | **Built (2026-12-12).** `/copilot` + `POST /api/v1/copilot`, roles OPS_MANAGER, INVENTORY_CONTROLLER, SUPERVISOR. Six read-only, tenant-scoped tools (order exposure, risk ranking, open cases by cause, reconciliation summary, plan status, SKU detail); no write tool exists. Default is **evidence mode**: a deterministic EN/AR router fills fixed templates from tool results and cites the source pages, no LLM. Claude (`claude-opus-5-5`, manual tool loop) runs only when `COPILOT_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` are set server-side; any provider failure falls back to evidence mode. Not configured in this repo or the demo; tests use a mocked SDK (`tests/integration/copilot.test.ts`, 9 tests) |
| Camera barcode scan | **Not built.** Manual entry only. No hardware needed |
| Offline queue | **Not built.** Failed submits show an explicit retry; the idempotency key makes retries safe |
| Photos on damage reports | Not built |
| RFID, drones, CV, real WMS writes | Out of scope (P2) |

## Real FLOW data dependencies

The model, the simulator and every number on screen come from synthetic data. Before any claim about FLOW:
historical counts with timestamps **and the book quantity at count time**, SKU/status/UOM mappings, snapshot and event exports, order allocations with pick times, count durations, safety classes, staff qualifications, unit costs and the posting policy.

## Known issues (exact)

1. **Demo clock drifts.** Business time is `demoNow + (wall clock − tenant creation)`. A demo started long after a reset shows later times and fewer upcoming picks. Run `npm run demo:reset` within the hour before presenting.
2. **Audit timestamps are wall-clock**, while domain records use the business clock, so audit times can differ from on-screen business times in the demo.
3. **Prediction drift on demo positions.** Most demo positions have imported count history *without* a book quantity (`COUNT_HISTORY_WITHOUT_BOOK_QTY`). Recency counts, but past outcomes are unknown. Eleven never-counted positions score above 0.9. The test-set band 0.9–1.0 differed only 56% of the time (n = 32), so `/predict` shows "Differed in testing" beside every raw score and flags data-quality issues.
4. A previous bug treated such counts as absent, which put every position at 99.9%. It is fixed (`features.py`) and covered by `tests/test_features_counts.py`.
5. Locale is a cookie, not a `/[locale]/` path segment as the brief suggested. One canonical route per page.
6. Some domain tables hold related IDs as UUID columns without declared Prisma relations. Integrity is enforced in services and transactions, not by foreign keys.
7. Blind-count accuracy on `/insights` is hidden until 20 blind counts with a stored book quantity exist ("Fewer than 20 records").
8. `npm audit --omit=dev` still reports **4 high** findings: `effect` and `deepmerge-ts` (the two packages plus their audit chain), reached only through `@prisma/client` → `prisma` (CLI, declared as a peer) → `@prisma/config`. The built server bundle contains no reference to either package (`grep` over `.next-build/server`: 0 hits); they run only when the Prisma CLI loads its config during migrate or generate on our own schema. The fix is Prisma 7, a major migration not attempted before the demo. Full `npm audit` adds dev-only Vitest 3 findings (`tinypool`, `@vitest/mocker`; fix is Vitest 5). zod was upgraded 3→4 to clear a runtime finding.
9. design-taste-frontend is a marketing-site kit (photographs, dealt heroes, scroll moments). This product is an Operate-mode tool, so only its transferable rules were applied (no captions, one system, tap sizes, contrast, reduced motion) and its finish gate was not run.
10. The largest-gap baseline used to be re-optimised by CP-SAT when chosen as a plan policy. It is now always the fixed greedy rule (integration test). Planner tie-breaks use location|SKU codes rather than regenerated database IDs, so repeated demo resets give identical plans.
11. `services/intelligence/.env` must hold the same token as `apps/web/.env`. `npm run setup` now writes both (mode 600). Earlier versions wrote only the web file.
12. Audit of 2026-12-11 (`docs/audit-2026-12-11.md`). Fixed:
    - A case waiting on a count now names the operator, location and due time, or shows the safety deferral and the supervisor's next step.
    - A newer export without its pair no longer floods the queue with cutoff-mismatch cases.
    - Safety deferrals are written to the case history.
    - Report decisions are race-safe.
    - The hero screens are covered by accessibility and Arabic checks.
13. Shift agent (`docs/agent.md`, `/agent`). Done, Tested:
    - Event-aware mid-shift re-planning with a permissioned tool registry and a deterministic playbook.
    - Two CP-SAT options: top-up, or re-plan of unstarted counts with a stability preference.
    - Supervisor approval with a stale-plan check.
    - Audited steps and an execution page in EN and AR.
    - Scenario I, live: 38 → 41 order lines protected, all three urgent lines included, one line given up and shown.
    - No language model; a person starts each run.
14. Design refinement pass (2026-12-11). Done, Tested:
    - Quiet `<Status>` indicator replaces filled chips in dense tables; codes never wrap.
    - Root scaling for large displays (≥1800px, ≥2400px); tablet top bar decluttered.
    - Teaching empty states for the shift agent and verification plan; shift agent summary on the control tower; reports month names and case-stage bars.
    - Admin tables scroll inside their panel: 0px page overflow at 390, 768, 1440 in EN and AR.
    - eslint, tsc, vitest 57, pytest 13, Playwright 47 (axe, EN+AR) green; 30 screenshots, 0 console errors.
15. Security, reliability and performance assessment (2026-12-11). Done, Tested: see `docs/security.md`, Assessment. Login limit no longer bypassable by a spoofed client address; bad ids return 404; per-user rate limits on expensive operations; one agent run per tenant with interrupted runs closed out; hung intelligence service falls back in ~1.6 s instead of 12 s; Vitest 5 clears the critical dev findings. vitest 61, pytest 13, Playwright 47, 41/41 live probes.
16. Release and demo readiness (2026-12-11). Done, Tested: `npm start` (production build), `/api/health`, `npm run demo:check` (rehearsal that measures rather than asserts, leaves a clean reset), `db:backup`/`db:restore`, deterministic fallback planner (worker ties no longer broken by regenerated ids). DEMO_GUIDE.md, DEPLOYMENT.md, PRESENTATION_FACTS.md, README updated. 47/47 browser tests against the production build.
17. Public demo on Netlify (2026-12-11). Done, Tested: https://talafi-demo.netlify.app with Netlify Database (migrations applied by Netlify), token-protected runtime reset plus a 3-hourly scheduled reset, intelligence disabled and labelled. `demo:check --runs 3` passed against the live site (plan 42/50 GREEDY_TS, agent 32→37 of 51, repeatable).
18. Pitch materials and Saudi Arabic pass (2026-12-11). Done, Tested:
    - `presentation/`: editable EN and AR (RTL) decks, 7 pitch slides plus an end slide, with print PDFs, timed presenter scripts, judge Q&A and a figure-to-source map. Built from `presentation/build-v3/`; both decks pass the OOXML validator.
    - App Arabic uses Saudi business terms: بند طلب for order line, مسؤول المنشأة for tenant admin, تشغيلات for simulation seeds. The Arabic solution PDF uses the same terms plus جوال for phone.
    - vitest 61, Playwright 47 (axe, EN+AR), tsc and eslint green; 31 screenshots (new: Arabic blind count), 0 console errors.

