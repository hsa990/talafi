# TALAFI | تلافي

**Predictive inventory and order assurance for third-party logistics.** TALAFI sits beside the ERP and WMS as an assurance layer. It does not keep its own stock ledger. It finds where the two systems and the shelf disagree, works out which customer order lines that puts at risk before picking, and plans the few counts that protect the most lines within today's counting minutes. Corrections go through people who are allowed to approve them.

> AI anticipates, optimization prioritizes, deterministic evidence verifies, authorized people decide.

Built for FLOW Hackathon 2026. **Every record in this repository is synthetic** (`Synthetic demo data / بيانات تجريبية`). There is no FLOW data, no client branding and no live integration.

## What works

IMPORT → RECONCILE → MAP ORDER EXPOSURE → PREDICT → OPTIMIZE → SAFE ASSIGNMENT → BLIND COUNT → INVESTIGATE → APPROVE → SOURCE ACKNOWLEDGE *(simulated)* → REVERIFY → REPORT → COMPARE POLICIES.

Then, when the shift changes, a **shift agent** reacts. A count might be deferred for safety, an urgent order might arrive, or counts might reveal a gap. The agent reads what changed, runs TALAFI's own tools, uses OR-Tools CP-SAT to compare topping up free minutes with re-planning counts nobody has started, and proposes the better option with measured numbers. A supervisor approves it. In the synthetic scenario it protects 41 order lines instead of 38, including all three urgent ones, and shows the one line it gives up. See [docs/agent.md](docs/agent.md).

`docs/status.md` lists exactly what is done, tested, simulated or not built.

## Prerequisites

- macOS or Linux, Node.js 22 or newer (tested on 26), npm.
- Python 3.9 or newer with `venv` (tested on 3.9.6).
- About 1.5 GB of disk space for dependencies. No Docker and no system PostgreSQL are needed: PostgreSQL 17 runs project-locally through the `embedded-postgres` npm package (data in `.data/pg`, port 54329).
- No API keys. Nothing calls a paid service.

## Quick start

```bash
npm run setup
```

```bash
npm run dev
```

Then open http://localhost:3000/demo and pick a role.

What `npm run setup` does:
1. Installs npm and pinned Python dependencies.
2. Writes `apps/web/.env` and `services/intelligence/.env` (owner-only) with one fresh local service token.
3. Starts PostgreSQL and applies migrations to `talafi` and `talafi_test`.
4. Generates fixtures, trains the model and runs the saved simulation experiment, but only if those outputs are missing. The experiment takes several minutes the first time.
5. Seeds the synthetic demo tenant.

`npm run dev` starts PostgreSQL (54329), the intelligence service (127.0.0.1:8008) and the web app (3000). It reuses any of them that are already running.

Before a demo, reset the clock and data:

```bash
npm run demo:reset
```

The demo clock starts at 08:00 business time and advances in real time.

## Tests

```bash
npm test
```

```bash
npm run test:py
```

```bash
npm run test:e2e
```

- `npm test` runs Vitest: unit tests, plus integration tests against the isolated `talafi_test` database.
- `npm run test:py` runs pytest for features, the model, the optimizer and the simulator.
- `npm run test:e2e` runs Playwright, covering security, every page in EN and AR with axe, and the live simulation. It resets the demo tenant first.

Results and dates are in `docs/test-report.md`.

## Repository

```
apps/web/                 Next.js 16 App Router, React 19, TypeScript strict, Prisma 6, Tailwind 4
  app/(app)/…             pages: control-tower, reconciliation, orders, predict, priority, exceptions, field, insights, lab, admin
  app/api/v1/…            route handlers (session, role, same-origin, zod)
  lib/domain/             pure logic: reconciliation, exposure, planner fallback, case machine, CSV
  lib/server/services/    tenant-scoped services, one per module
  messages/en.json, ar.json
  prisma/                 schema and migrations (check constraints, append-only audit trigger)
  tests/unit, tests/integration, tests/e2e
services/intelligence/    FastAPI: features, logistic regression and CatBoost training, CP-SAT planner, discrete-event simulator
fixtures/demo/            deterministic synthetic CSVs and the scenario manifest (A–H)
artifacts/                screenshots, saved simulation run, E2E report
docs/                     architecture, domain rules, API, security, evaluation, model card, runbook, status, reviews
infra/                    Docker Compose and Dockerfiles (written, not run: no Docker on the build machine)
```

## Documents

[Shift agent](docs/agent.md) · [Architecture](docs/architecture.md) · [Domain rules](docs/domain-rules.md) · [API contract](docs/api.md) · [Security](docs/security.md) · [Evaluation and simulation results](docs/evaluation.md) · [Model card](docs/model-card.md) · [Demo runbook](docs/demo-runbook.md) · [Test report](docs/test-report.md) · [Audit 2026-12-11](docs/audit-2026-12-11.md) · [Status](docs/status.md) · [Implementation plan](docs/implementation-plan.md) · [Hostile judge review](docs/hostile-judge-review.md) · [Pitch evidence](docs/pitch-evidence.md) · [Product](PRODUCT.md) · [Design](DESIGN.md) · [CSV templates](docs/templates/)

## Deployment

Local is the supported target. `infra/` holds a Compose stack (web, intelligence, postgres; non-root images; database and intelligence service on a private network) for a container host. It has not been run, and nothing has been deployed. A public deployment needs HTTPS, a managed private PostgreSQL, backups, a real secret for `INTELLIGENCE_TOKEN` and `DEMO_MODE=false`, or an isolated demo-only tenant.
