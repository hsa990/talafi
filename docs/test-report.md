# Test report

The final run was on **2026-12-11** (started 17:40 UTC) on macOS arm64, 8 GB RAM, Node 26, Python 3.9.6, and embedded PostgreSQL 17. It ran after the last code change, the shift agent (`docs/agent.md`). Raw logs are in `artifacts/test-report/` (`*.log`, plus the Playwright JSON `e2e.json`).

| Suite | Command (from `apps/web` unless noted) | Result |
|---|---|---|
| Lint | `npx eslint .` | clean (exit 0) |
| Types | `npx tsc --noEmit -p .` | clean (exit 0) |
| Unit + integration | `npx vitest run` (Vitest 5) | **61 passed**, 0 failed (8 files) |
| Python | `cd services/intelligence && .venv/bin/python -m pytest -q` | **13 passed** |
| End-to-end | `npx playwright test` (Chromium; resets the demo tenant first) | **47 passed**, 0 failed, 0 flaky |
| HTTP journeys (audit) | Two scripts drive every role over the API against the running app and check the database | 0 failures |
| Shift agent scenario I | `node scripts/scenario-disruption.mjs --run` after `npm run demo:reset`, run twice | identical both times: 38 → 41 order lines protected, 3 of 3 urgent lines, 1 line given up (`docs/agent.md`) |
| Production build | `NEXT_DIST_DIR=.next-build npx next build` | compiled, all routes built |
| Setup from scratch (env path) | `node scripts/setup.mjs --skip-install` with `services/intelligence/.env` removed | recreated with the same token, mode 600; migrations, seed and saved lab run OK |
| Screenshots | `node scripts/screenshots.mjs` | 30 captured, 0 console errors |
| Security probes (2026-12-11) | 41 live HTTP probes: unauthenticated, wrong role, CSRF, malformed input, oversized body, bad ids, blind count, headers, login brute force, agent flood | **41 passed** (`docs/security.md`, Assessment) |
| Production build, browser suite | `npm start` (port 3100), then `E2E_URL=http://localhost:3100 npx playwright test` | **47 passed** (`artifacts/test-report/e2e-production.log`) |
| Pre-demo rehearsal | `TALAFI_URL=http://localhost:3100 npm run demo:check -- --runs 3` | all passed: 7 accounts, 14 role pages, plan 42 of 50 (CP-SAT optimal) vs baseline 19, agent 38 → 41 of 52 on 3 of 3 clean resets (`artifacts/test-report/demo-check.log`) |
| Fallback rehearsal | same, with the intelligence service stopped | plan 42 of 50 (`GREEDY_TS`, labelled fallback), agent 32 → 37 of 51, identical on 3 clean resets after the worker tie-break fix |
| Hosted demo (Netlify) | `TALAFI_URL=https://talafi-demo.netlify.app TALAFI_RESET_TOKEN=… npm run demo:check -- --runs 3` | all passed: plan 42 of 50 (`GREEDY_TS`, no model service), agent 32 → 37 of 51 on 3 of 3 remote resets (`artifacts/test-report/demo-check-netlify.log`) |
| Backup and restore | `npm run db:backup`, then `db:restore` | 52 MB snapshot restored; servers reconnected; health `ok` |
| Outage drills | intelligence service stopped, then replaced by a listener that never answers | pages, planning and the agent keep working (`docs/security.md`) |

Root shortcuts: `npm test`, `npm run test:py`, `npm run test:e2e`.

## What the suites cover

**Unit (37).**
- Rate limiter (2): limit then 429 `RATE_LIMITED`; independent keys and a sliding window.
- Reconciliation (9): three truths; a full outer join where missing is never zero; posting grace; duplicates; reversals; cutoff non-comparability; reservations; partial, stale and rolled-forward counts; determinism.
- Exposure (6): no double claim of shared stock; unverified or unknown is never ready; pick-face vs warehouse shortage.
- Planner (10): scenario C 7 vs 3; mid-shift committed minutes and the `COMMITTED_TIME` rejection; keeping counts with their operator unless that loses a line; safety exclusion (F); qualification and access windows; multi-position lines; deadlines; mandatory tasks; ML weighting is dominated by confirmed shortages; a randomised property test for schedule validity.
- Case machine (8): illegal jumps; self-approval; admin no-bypass; evidence paths; approval ≠ closure; remaining shortage; system-only transitions; cancel reason.
- CSV (2): quoting, and formula injection with negative numbers kept.

**Integration (16), against PostgreSQL with the intelligence service down.**
- Seeded scenarios A, G, E, C and D.
- Duplicate imports.
- The largest-gap policy is a fixed rule.
- Plan approval segregation.
- Blind task payloads.
- The scenario B count with safety checks and idempotent replay.
- The full scenario A case lifecycle up to simulated acknowledgment and re-verification.
- Supervisor self-approval.
- Scenario H dispositions.
- Tenant isolation.
- Operator case access, and the append-only audit log.

**Integration: shift agent (8), same conditions; the file reseeds before and after.**
- A double click starts one run (`AGENT_BUSY` for the second); a run left `RUNNING` by a restart is closed as `FAILED`/`INTERRUPTED`, audited, instead of blocking later runs.
- The registry has no approve, count, correct, export, adjust or close tool, and no tool for floor operators.
- The decision rule.
- Operators and client viewers are refused.
- Scenario I end to end:
  - every step recorded in order and audited;
  - the deferred position and the in-progress count are not re-planned;
  - the proposal is a draft;
  - the controller cannot approve it;
  - supervisor approval applies the changes shown;
  - no operator is double-booked.
- `PLAN_STALE` when a count starts before approval.
- The manager's reconciliation step is blocked and the run continues.

**Python (13).**
- Observations contain no truth; policies cannot read hidden truth.
- Common random numbers; reproducible worlds; post-cutoff records ignored.
- Model artifact checksum and determinism.
- CP-SAT matches the TypeScript solver on scenario C and respects safety and qualification.
- CP-SAT mid-shift: no new work inside committed minutes; counts stay with their operator unless that loses a line; the same input gives the same schedule.
- The API requires the token.
- Two count-history regressions: a missing book quantity is not treated as absent history.

**End-to-end (47).**
- Security (13): 401 error shape; forged cookie; cross-site POST; no quantities in operator API JSON or HTML; operator 403s; body-sent role or tenant ignored; client viewer limits; plan proposer ≠ approver; drafter ≠ approver; admin cannot approve; stale version → 409; operators and client viewers cannot run or read the shift agent, and cross-site runs are refused.
- UI (25): the demo picker, then 12 pages × English and Arabic (now including `/agent`). Each check covers render, `<h1>`, RTL direction in Arabic, no raw translation keys, no console errors, and **no serious or critical axe violations** (WCAG 2 A/AA rules).
- Lab (2): a live 1-seed simulation persists as COMPLETED next to the saved 20-seed run; an operator cannot start runs.
- Shift agent (1): a controller runs it from the page; steps and the decision appear; the plan stays a draft; axe clean.
- Screens (6), each in English and Arabic:
  - The sign-in page.
  - A case waiting on a blind count, which must name who counts where and never say "no action".
  - The blind-count screen at 390 px: submit is locked until the safety checks, and there is no sideways scroll.
  - All with axe, no raw keys and no console errors.

## Manually verified in the running app (2026-12-11)

These plan figures are on a freshly reset demo at business 08:00. Two consecutive resets gave identical results when planned at the same business minute. The greedy baseline reads 20 a few minutes later, as in screenshot 05, because deadlines move with the clock.

| Policy | Budget | Zone | Solver | Covered lines | Minutes | Counts | Largest-gap baseline |
|---|---|---|---|---|---|---|---|
| Rules | 180 | all | CP-SAT optimal | 42/50 | 180 | 25 | 19 lines in 176 min |
| Rules + model | 180 | all | CP-SAT optimal | 42/50 | 180 | 25 | — |
| Largest gap | 180 | all | fixed greedy rule | 19/50 | 176 | 24 | — |
| Rules | 60 | all | CP-SAT optimal | 24/50 | 60 | 9 | 7 |
| Rules | 12 | M | CP-SAT optimal | 7/16 | 12 | 2 | 3 |

With the intelligence service stopped (and the demo reseeded), the same requests were solved by the TypeScript solver: greedy for all zones, exact for zone M, with 42/50, 24/50 and 7/16 covered. The plan stores a fallback reason, which the page shows as a notice. With no predictions, the rules + model policy was refused with `PREDICTIONS_UNAVAILABLE`.

## Not tested

- Docker Compose (no Docker on this machine).
- Browsers other than Chromium.
- A real phone, and screen readers beyond the axe checks.
- Load and performance.
- `pip-audit`.
- Penetration testing.
