# Architecture

One web app, one private Python service, one database. The design keeps the core working when Python or any AI is unavailable.

```
 Browser (EN/AR, desktop + phone)
    │  HTTPS in production · HttpOnly session cookie · same-origin check on every write
    ▼
 apps/web  — Next.js 16 App Router (Node runtime)
    ├─ app/(app)/*            server components read through services, client components post to /api/v1
    ├─ app/api/v1/*           route(): session → role → same-origin → zod body (size-capped) → service
    ├─ lib/server/services/*  tenant-scoped business logic; every write in a transaction with an audit event
    ├─ lib/domain/*           pure deterministic logic (reconcile, exposure, planner fallback, case machine, CSV)
    └─ Prisma ──────────────► PostgreSQL 17  (check constraints, append-only audit trigger)
    │
    │  Bearer service token · 8 s timeout (120 s for simulations) · zod-validated responses
    ▼
 services/intelligence — FastAPI on 127.0.0.1:8008 (never called by the browser)
    ├─ features.py   as-of feature builder (feature contract talafi-features-v1)
    ├─ ml/           training (logistic regression + CatBoost candidates), calibrated inference
    ├─ optimizer/    OR-Tools CP-SAT verification planner
    └─ simulator/    discrete-event warehouse world with hidden truth, policies, paired experiments
```

## Shift agent

`lib/server/agent/` holds a tool registry and a deterministic playbook that re-plans the rest of the shift when it changes: deferrals, urgent orders, counts. Each run and step is stored (`AgentRun`, `AgentStep`) and audited. The agent solves two mid-shift options with the same planner (`TOP_UP` keeps every assigned count; `REPLAN` may change unstarted ones, preferring to keep each count with its operator), proposes the better one as a draft, and stops for a supervisor. Details, evaluation and measured results: [agent.md](agent.md).

## Degraded modes

| Down | Effect |
|---|---|
| Intelligence service | Import, reconciliation, exposure, cases, field, reports and the deterministic planner keep working. The planner falls back to the TypeScript solver: exact subset search for small inputs, deadline-aware greedy above that, with a feasibility check. The plan shows `fallback` and the solver used. Risk ranking keeps the last persisted run, and refresh returns 503 `INTELLIGENCE_UNAVAILABLE`. The live simulation is unavailable; the saved run stays visible. |
| Any LLM | Nothing changes. No LLM is used. |
| Orders file missing | Reconciliation still runs; exposure says it is unavailable. |

## Data flow for one day

1. **Import.** Each file is checksummed. A re-upload of identical bytes becomes a `DUPLICATE` batch with no new rows. Rows are validated, normalised to base UOM and integer quantities, and stored with provenance. Rejected rows are kept with reasons and can be downloaded.
2. **Reconcile.** ERP and WMS snapshots at the same cutoff are joined fully on SKU, with status semantics from `InventoryStatusMapping`. Events between cutoff and now explain or fail to explain gaps (posting grace, overdue, suspected duplicate). Counts give shelf evidence only at their own time and scope. Each SKU gets one classification. Non-comparable stays non-comparable.
3. **Expose.** Open order lines due within 48 hours consume eligible stock once, earliest pick first, so no unit is promised twice. Each line is confirmed short, pick-location short, possible exposure, unknown, records agree but unverified, ready (verified) or staged.
4. **Predict.** Per SKU-location features are computed as of now and scored by the persisted model. Predictions are stored with model version, as-of time and the top contributions.
5. **Plan.** Candidate count tasks have durations, safety class, required qualification and access window. CP-SAT maximises distinct order lines whose every required count fits before their useful deadline. ML mode adds risk weights only for unverified positions. A supervisor who did not propose the plan approves it, and only then are tasks assigned.
6. **Count.** The operator sees location, SKU and safety checks, never the expected quantity. The server stores the book quantity at count time for later comparison.
7. **Case.** Each case moves through a server-enforced state machine. Deterministic hypotheses carry evidence strength (not a probability). Correction proposals are approved by someone else. Instructions export as CSV. The source owner's reimport, or in the demo the labelled simulated acknowledgment, precedes re-verification.
8. **Report.** KPIs come with method and n. Monthly history is split by cause certainty. Case ageing is shown.

## Clock

Demo tenants run on a business clock: `businessNow = demoNow + (wall clock − tenant.createdAt)`. Real tenants use the wall clock. Audit events always use the wall clock.

## Contracts

- **Web API:** `docs/api.md`. Request bodies are zod schemas in the route files and `lib/server/schemas.ts`.
- **Web → intelligence:** pydantic models in `services/intelligence/app/*.py`, mirrored by zod response schemas in `lib/server/intelligence.ts`. A feature-contract version is checked on every prediction (409 on mismatch) and a plan contract version on every solve.

## Why this shape

- A single deployable web app keeps authorization in one place.
- Python is used where its libraries are the real advantage (CP-SAT, scikit-learn, CatBoost, simulation).
- PostgreSQL constraints back up the rules that matter most (non-negative quantities, non-zero corrections, approver ≠ proposer, append-only audit).
