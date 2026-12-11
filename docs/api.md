# API contract — `/api/v1`

## Conventions for every route

- **Auth:** a server session cookie (`talafi_session`, HttpOnly, SameSite=Lax, Secure in production). The token is stored hashed. Tenant, user, role, site and client come from the session only; any of these in a request body is ignored.
- **Writes:** `Origin` must match the host or the request gets 403 `CSRF`. JSON bodies are size-capped and parsed with zod. Unknown fields are stripped.
- **Errors:** always this shape, with `x-request-id` echoed:

  ```json
  { "code": "STALE_VERSION", "message": "This case changed since you opened it. Refresh to see the latest.", "fieldErrors": null, "requestId": "…" }
  ```

- **Statuses:** 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` / `CSRF` / `SELF_APPROVAL_FORBIDDEN`, 404 `NOT_FOUND` (also used for other tenants' IDs, so existence is not leaked), 409 conflicts (`STALE_VERSION`, `ILLEGAL_TRANSITION`, guard codes, `IDEMPOTENCY_CONFLICT`), 413 `FILE_TOO_LARGE` / `TOO_MANY_ROWS`, 422 `VALIDATION_FAILED` with `fieldErrors`, 429 login rate limit, 503 `INTELLIGENCE_UNAVAILABLE`.
- **Format:** timestamps are ISO-8601 UTC. Quantities are integers in base units. Money is integer halalas (as a string when it may exceed 2^53).

## Routes

| Method and path | Roles | Body / query → response |
|---|---|---|
| `POST /auth/login` | public (8 attempts / 15 min, then 429) | `{email,password}` → `{home}` |
| `POST /auth/demo` | public, `DEMO_MODE=true` only | `{role, userKey?}` → session in the isolated demo tenant |
| `POST /auth/logout` | any | — |
| `POST /locale` | any | `{locale:'en'|'ar'}` sets the cookie |
| `GET /imports` | controller, supervisor, manager | recent batches with accepted/rejected counts |
| `POST /imports/preview` | controller, supervisor | `{kind,fileName,text}` → stats, row errors, duplicate flag; nothing stored |
| `POST /imports` | controller, supervisor | same body → commits batch (`ACCEPTED`/`PARTIAL`/`DUPLICATE`) |
| `GET /imports/template?kind=` | any signed-in | CSV header and example row |
| `GET /imports/sample?file=` | controller, supervisor, manager; demo session | fixed allowlist of synthetic fixture files (`hidden_truth.json` is never served) |
| `GET /imports/:id/errors` | controller, supervisor, manager | CSV of rejected rows |
| `POST /reconciliation/run` | controller, supervisor | → `{runId, counts, casesOpened}` |
| `GET /reconciliation/export` | controller, supervisor, manager | CSV, synthetic header, `UNKNOWN`/`NOT_COMPARABLE` never 0 |
| `POST /orders/lines/:id/decision` | supervisor, manager | `{decision: SHIP_PARTIAL|HOLD|REALLOCATE|CLIENT_DECISION_REQUIRED|CANCEL_REQUESTED, reason≥5, locationCode?}`; reallocation requires fresh verified free stock at the target |
| `POST /orders/lines/:id/dispatch` | supervisor, manager | `{shippedQty, note?}` actual outcome; short quantity is derived on the server |
| `POST /predictions/refresh` | manager, controller | → `{count, modelVersion}` or 503 |
| `GET /plans` | controller, supervisor, manager | latest plan, zones, prediction freshness, task counts |
| `POST /plans` | controller, supervisor, manager | `{policy: DETERMINISTIC|ML_ENHANCED|LARGEST_GAP, budgetMins 4–960, zone?}` → stored draft with solver, status, schedule, omitted reasons, baseline |
| `POST /plans/:id/approve` | supervisor ≠ proposer | `{reason?}` → assigns count tasks |
| `POST /plans/:id/reject` | supervisor | `{reason}` |
| `GET /agent?run=` | controller, supervisor, manager | latest (or given) shift agent run with steps, outcome and linked plan status; live signals since the last run; tool registry with what your role may use |
| `POST /agent/runs` | controller, supervisor, manager | runs the shift agent as you; returns `{runId, status: PROPOSED|NO_ACTION|BLOCKED|FAILED, planId, outcome}`. It can propose a draft plan; it cannot approve. `409 AGENT_BUSY` while another run is in progress |
| `GET /field/tasks` | operator, supervisor | own tasks: location, SKU, UOM, safety class, due time (**no quantities**) |
| `POST /field/tasks/:id/start` | operator, supervisor | `{version}` |
| `POST /field/tasks/:id/count` | assigned operator | `{observedQty, uom, checks[], idempotencyKey, version}` → `{status, countId, replayed}` only |
| `POST /field/tasks/:id/defer` | operator, supervisor | `{reason}` |
| `POST /field/reports` | operator, supervisor | `{kind: DAMAGE|RETURN, skuCode, locationCode, quantity, reason, safeToHandle, idempotencyKey}` |
| `POST /field/reports/:id/decide` | supervisor ≠ reporter | `{decision: RELEASED_SELLABLE|QUARANTINED|RETURN_TO_VENDOR|WRITE_OFF_PROPOSED, note}`, limited to the dispositions allowed for the report kind |
| `POST /field/reports/:id/ack` | controller, supervisor | records source acknowledgment |
| `GET /cases?state=open|closed|all` | manager, controller, supervisor, client viewer (own client), admin | list |
| `GET /cases/:id` | same | case, latest-run evidence, at-opening values, hypotheses, proposals, counts, events, history, allowed actions |
| `POST /cases/:id/transition` | role per transition | `{to, version, reason?}` → `{state, version}` |
| `POST /cases/:id/proposals` | controller, supervisor | `{source, locationCode?, deltaQty≠0, reason, version}` |
| `POST /cases/:id/simulate-ack` | controller, supervisor; demo session | **simulated** source acknowledgment, labelled in data and UI |
| `POST /corrections/export` | controller, supervisor, manager | CSV of approved instructions; marks them `EXPORTED`; `x-instruction-count` |
| `GET /insights/monthly` | manager, controller, supervisor | monthly metrics CSV (`UNKNOWN` for missing money) |
| `GET /lab/runs` | manager, controller | saved run and the last 5 live runs |
| `POST /lab/runs` | manager, controller | `{seeds[1–5], regime, horizonDays 1–14, budgetMins 10–480, auditMins, policies}` → `{id,status}`; 409 if another run is in progress |
| `GET /admin/audit?entity&action&before&limit≤200` | admin, manager | cursor-paginated audit events |
| `PATCH /admin/sites/:id` | tenant admin | `{postingGraceMins, physicalStaleHours, dispatchSlaHours, correctionBufferMins, reason}`; audited with before and after |

Server-rendered pages read through the same services, with the same tenant and role checks.

## Intelligence service (private, `127.0.0.1:8008`)

All `/v1/*` routes need `Authorization: Bearer $INTELLIGENCE_TOKEN` (constant-time compare). Bodies are capped at 4 MB. There are no public docs pages.

| Route | Purpose |
|---|---|
| `GET /health`, `GET /ready` | liveness; readiness includes model loaded |
| `GET /v1/model` | model version, metrics, feature contract |
| `POST /v1/predict` | `{featureContract, histories[]}` → scores, top contributions, data-quality issues; 409 on contract mismatch |
| `POST /v1/plan` | plan input (contract v1, ≤400 tasks, ≤2000 lines) → CP-SAT result; re-validated by the web app |
| `POST /v1/simulate` | `{seeds≤5, regime, horizonDays≤14, budgetMins, auditMins, policies}` → paired experiment summary |

Mid-shift plans (from the shift agent) carry `context.mode` (`TOP_UP` or `REPLAN`) and `changes`. Approving a `REPLAN` returns `{tasksCreated, kept, reassigned, cancelled}`. If any count the plan would change has started or moved since it was proposed, approval returns `409 PLAN_STALE`.
