# Implementation plan and decisions

This follows the mandate's phase order, which protects the P0 loop first. All phases ran on 2026-12-11. `docs/status.md` records the outcome.

| Phase | Scope | Result |
|---|---|---|
| 0 | Inspect machine and skills; PRODUCT.md, DESIGN.md, CLAUDE.md; choose versions | Done. No Docker or system Postgres on the machine, so `embedded-postgres` was used |
| 1 | Auth, tenant isolation, schema and migrations, fixtures and seed, shell and design system, import and reconciliation, control tower | Done |
| 2 | Order exposure, deterministic planner, mobile blind count, cases with approval, simulated acknowledgment, re-verification, reports | Done |
| 3 | Python features, model training and evaluation, predictions UI, CP-SAT with fallback, simulator with baselines and ablation, saved and live runs | Done |
| 4 | Copilot (P1) | Not built (no approved key or budget); documented |
| 5 | Visual review in browser at 5 widths × 2 languages, accessibility (axe), security tests, lint, build, docs | Done. Compose not runnable here |
| 6 | Critical audit: two HTTP journeys through every role, a database check, UI review, fixes | Done. 2 P0 and 3 P1 issues fixed and re-verified; 3 P1 issues accepted and documented (`docs/audit-2026-12-11.md`) |
| 7 | Innovation review and shift agent: compare candidate technologies against simpler alternatives; build event-aware mid-shift re-planning with a tool registry, commitments, stability, human approval and an execution page; measured scenario I | Done (`docs/agent.md`). Not built by decision: LLM copilot (no budget; no decision a model adds here), MCP server (next step), A2A, camera/voice, RAG |

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| One Next.js app plus one private FastAPI service | Authorization in one place; Python only where its libraries matter | Two runtimes to install |
| Embedded PostgreSQL 17 through npm | No Docker or system install allowed or available; real Postgres semantics (triggers, check constraints) | Single-user local database |
| Prisma 6 with raw SQL migrations for constraints and the audit trigger | Typed queries plus database-enforced invariants | Some relations held as plain UUID columns (`status.md` #6) |
| Locale in a cookie, not `/[locale]/` paths | One canonical route per page; simpler auth redirects | Deviation from the suggested path layout |
| Logistic regression selected over CatBoost | Won on validation; transparent coefficients serve as explanations | CatBoost was marginally higher on test; the selection rule was kept |
| Rules as default planner policy | The ML ablation was not significant | The model stays an option, labelled experimental |
| Simulated source acknowledgment | No live ERP or WMS write; the brief forbids fake integrations | Clearly labelled in data, UI and exports |
| Business clock for demo tenants | Stable 08:00 story with real-time progression | Drift if not reset; audit stays wall-clock |
| design-taste-frontend applied in part | It is a marketing-site kit; TALAFI is an Operate-mode tool | Its finish gate was not run (`status.md` #9) |

## Next steps (if a pilot follows)

1. Shadow mode: read-only CSV imports from one zone, daily, for 4–6 weeks, with no plan approvals acted on.
2. Collect counts with the book quantity at count time, plus a fixed random-audit allowance, as labels and an unbiased check.
3. Retrain on FLOW data and re-run the ablation. Keep rules as default unless the model wins on paired, pre-registered metrics.
4. A real source-acknowledgment adapter (reimport or read API), never writes.
5. Production hardening from `docs/security.md`: HTTPS, managed database, backups, CSP nonces, monitoring.
