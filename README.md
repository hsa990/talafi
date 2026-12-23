# TALAFI | تلافي

**Predictive inventory and order assurance for third-party logistics.** TALAFI sits beside the ERP and WMS as an assurance layer. It does not keep its own stock ledger. It finds where the two systems and the shelf disagree, works out which customer order lines that puts at risk before picking, and plans the few counts that protect the most lines within today's counting minutes. Corrections go through people who are allowed to approve them.

> AI anticipates, optimization prioritizes, deterministic evidence verifies, authorized people decide.

**Try it:** https://talafi-demo.netlify.app/demo (synthetic data; planning runs on the labelled fallback solver there).

**For judges and presenters:** [DEMO_GUIDE.md](DEMO_GUIDE.md) (how to run and present the demo, backup scenarios) · [PRESENTATION_FACTS.md](PRESENTATION_FACTS.md) (every figure, with its source) · [DEPLOYMENT.md](DEPLOYMENT.md) (run modes, environment, health, backup, rollback).

Built for FLOW Hackathon 2026. **Every record in this repository is synthetic** (`Synthetic demo data / بيانات تجريبية`). There is no FLOW data, no client branding and no live integration.

## What works

IMPORT → RECONCILE → MAP ORDER EXPOSURE → PREDICT → OPTIMIZE → SAFE ASSIGNMENT → BLIND COUNT → INVESTIGATE → APPROVE → SOURCE ACKNOWLEDGE *(simulated)* → REVERIFY → REPORT → COMPARE POLICIES.

Then, when the shift changes, a **shift agent** reacts. A count might be deferred for safety, an urgent order might arrive, or counts might reveal a gap. The agent reads what changed, runs TALAFI's own tools, uses OR-Tools CP-SAT to compare topping up free minutes with re-planning counts nobody has started, and proposes the better option with measured numbers. A supervisor approves it. In the synthetic scenario it protects 41 order lines instead of 38, including all three urgent ones, and shows the one line it gives up. See [docs/agent.md](docs/agent.md).

`docs/status.md` lists exactly what is done, tested, simulated or not built.

## Controls

| Control | How it works here |
|---|---|
| Segregation of duties | The person who proposes a correction cannot approve it. The application checks this, and so does a [database constraint](apps/web/prisma/migrations/20261211120345_domain_constraints/migration.sql) |
| Audit trail | Audit events are append-only: a database trigger blocks updates and deletes, except when the demo data is reset |
| Blind counts | Floor staff count without seeing the quantity the system expects |
| Access | Role-based, with every query scoped to one tenant |
| Source systems | Nothing is written back to the ERP or WMS. In this prototype the source acknowledgement is simulated |

The threat model and open issues are in [docs/security.md](docs/security.md). This is a prototype, and nothing here claims compliance with a standard.

## Team

Hisham Albaiti and Riyadh Barnawi. Hisham did the implementation.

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

### For a live demo: the production build plus a rehearsal

```bash
npm start
```

```bash
npm run demo:check
```

- `npm start` builds once (into `apps/web/.next-build`) and serves the production build on port 3000. It reuses PostgreSQL and the intelligence service if they are running.
- `npm run demo:check` signs in every demo account and opens every role's pages. It then rehearses the flagship scenario twice from clean resets and leaves a clean reset behind. The last run printed 38 → 41 order lines protected, identical each time.
- Health: http://localhost:3000/api/health.

To reset only the data and clock:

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

- Run `E2E_URL=http://localhost:3000 npx playwright test` from `apps/web` to run the browser suite against a production build you already started.

Results and dates are in `docs/test-report.md`: 61 unit and integration, 13 Python and 47 browser tests, all passing. The browser suite also passes against the production build. The security assessment is in `docs/security.md`.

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

[Demo guide](DEMO_GUIDE.md) · [Presentation facts](PRESENTATION_FACTS.md) · [Deployment](DEPLOYMENT.md) · [Shift agent](docs/agent.md) · [Architecture](docs/architecture.md) · [Domain rules](docs/domain-rules.md) · [API contract](docs/api.md) · [Security](docs/security.md) · [Evaluation and simulation results](docs/evaluation.md) · [Model card](docs/model-card.md) · [Demo runbook](docs/demo-runbook.md) · [Test report](docs/test-report.md) · [Audit 2026-12-11](docs/audit-2026-12-11.md) · [Status](docs/status.md) · [Implementation plan](docs/implementation-plan.md) · [Hostile judge review](docs/hostile-judge-review.md) · [Pitch evidence](docs/pitch-evidence.md) · [Product](PRODUCT.md) · [Design](DESIGN.md) · [CSV templates](docs/templates/)

## Deployment

- **Local** (`npm start`) is the full stack used for the live demo.
- **Public demo link:** https://talafi-demo.netlify.app. It is synthetic only, re-seeded every 3 hours, and has no model service, so plans use the labelled TypeScript fallback. Deploy with `npm run deploy:netlify`.

Run modes, environment variables, health checks, backup and restore (`npm run db:backup` / `db:restore`), rollback, Netlify and the fallback ladder are in [DEPLOYMENT.md](DEPLOYMENT.md). `infra/` holds a Compose stack that has never been run. A deployment with real data needs:
- HTTPS with `COOKIE_SECURE=true`;
- `DEMO_MODE=false`, or an isolated demo-only tenant;
- managed private PostgreSQL with backups;
- a real `INTELLIGENCE_TOKEN` from a secret store.
