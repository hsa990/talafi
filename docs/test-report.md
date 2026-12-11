# Test report

The final run was on **2026-12-11** (started 16:18 UTC) on macOS arm64, 8 GB RAM, Node 26, Python 3.9.6, and embedded PostgreSQL 17. It ran after the last code change, the audit fixes in `docs/audit-2026-12-11.md`. Raw logs are in `artifacts/test-report/` (`*.log`, plus the Playwright JSON `e2e.json`).

| Suite | Command (from `apps/web` unless noted) | Result |
|---|---|---|
| Lint | `npx eslint .` | clean (exit 0) |
| Types | `npx tsc --noEmit -p .` | clean (exit 0) |
| Unit + integration | `npx vitest run` | **49 passed**, 0 failed (6 files) |
| Python | `cd services/intelligence && .venv/bin/python -m pytest -q` | **11 passed** |
| End-to-end | `npx playwright test` (Chromium; resets the demo tenant first) | **43 passed**, 0 failed, 0 flaky |
| HTTP journeys (audit) | Two scripts drive every role over the API against the running app and check the database | 0 failures |
| Production build | `NEXT_DIST_DIR=.next-build npx next build` | compiled, all routes built |
| Setup from scratch (env path) | `node scripts/setup.mjs --skip-install` with `services/intelligence/.env` removed | recreated with the same token, mode 600; migrations, seed and saved lab run OK |
| Screenshots | `node scripts/screenshots.mjs` | 26 captured, 0 console errors |

Root shortcuts: `npm test`, `npm run test:py`, `npm run test:e2e`.

## What the suites cover

**Unit (33).**
- Reconciliation (9): three truths; a full outer join where missing is never zero; posting grace; duplicates; reversals; cutoff non-comparability; reservations; partial, stale and rolled-forward counts; determinism.
- Exposure (6): no double claim of shared stock; unverified or unknown is never ready; pick-face vs warehouse shortage.
- Planner (8): scenario C 7 vs 3; safety exclusion (F); qualification and access windows; multi-position lines; deadlines; mandatory tasks; ML weighting is dominated by confirmed shortages; a randomised property test for schedule validity.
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

**Python (11).**
- Observations contain no truth; policies cannot read hidden truth.
- Common random numbers; reproducible worlds; post-cutoff records ignored.
- Model artifact checksum and determinism.
- CP-SAT matches the TypeScript solver on scenario C and respects safety and qualification.
- The API requires the token.
- Two count-history regressions: a missing book quantity is not treated as absent history.

**End-to-end (43).**
- Security (12): 401 error shape; forged cookie; cross-site POST; no quantities in operator API JSON or HTML; operator 403s; body-sent role or tenant ignored; client viewer limits; plan proposer ≠ approver; drafter ≠ approver; admin cannot approve; stale version → 409.
- UI (23): the demo picker, then 11 pages × English and Arabic. Each check covers render, `<h1>`, RTL direction in Arabic, no raw translation keys, no console errors, and **no serious or critical axe violations** (WCAG 2 A/AA rules).
- Lab (2): a live 1-seed simulation persists as COMPLETED next to the saved 20-seed run; an operator cannot start runs.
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
