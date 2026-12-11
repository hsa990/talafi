# Security, privacy and safety

This is a prototype hardened for a local demo on synthetic data. It is **not** certified, audited or production-ready, and nothing here claims compliance with PDPL or any standard.

## Threat model and controls

| Threat | Control | Verified by |
|---|---|---|
| Cross-tenant or cross-client read/write | Tenant, site and client come from the server session only. Every query filters by `tenantId`. Client viewers are restricted to their `clientId`. Other tenants' IDs return 404 | integration "tenant isolation"; E2E tampered role/tenant body |
| Operator learns the expected quantity (breaks the blind count) | Field APIs and pages never select book, ERP or WMS quantities. The count response is `{status,countId,replayed}` | integration + E2E key scan of API JSON and page HTML |
| Forged approval, self-approval, admin bypass | Role and segregation checks in services. DB check `approvedById <> proposedById`. Plan approver ≠ proposer. Report decider ≠ reporter. Tenant admin has no approval transitions | integration; E2E `SELF_APPROVAL_FORBIDDEN`, admin 403 |
| CSRF | SameSite=Lax cookie, plus an exact `Origin` = host check on every mutating route. `X-Forwarded-Host` is used only when `TRUST_PROXY=true` | E2E cross-site POST → 403 `CSRF`; live probes: no Origin, spoofed forwarded host → 403 |
| Session theft or forgery | 32-byte random token; only its SHA-256 is stored; HttpOnly; Secure in production; expiry; logout destroys the session | E2E forged cookie → 401 |
| Credential stuffing | Argon2id (`@node-rs/argon2`, 19 MiB, t=2). Failed attempts per 15 minutes: 8 per email and client, 20 per email from anywhere → 429. The client address comes from `X-Forwarded-For` only when `TRUST_PROXY=true`. Unknown emails verify against a real dummy hash, so timing matches. Generic error text. Login replaces any existing session | live probe: rotating `X-Forwarded-For` is still limited; timing 24 ms vs 23 ms |
| Stale or concurrent updates | Optimistic `version` on cases, tasks and plans; 409 `STALE_VERSION` | E2E stale version; unit tests |
| Duplicate imports and replayed counts | File checksum dedupe; unique source event IDs; idempotency keys bound to user and tenant | integration duplicate batch, scenario B replay |
| CSV formula injection | Text cells starting `= + - @ \t \r` are prefixed with `'` on export (plain numbers such as `-5` are kept); imports are parsed as data and never evaluated | `csv.test.ts` |
| Request flooding | Per-user sliding-window limits in the API wrapper: 120 mutations a minute overall; agent runs and plans 10 a minute, predictions and lab runs 6, imports 20, previews 30 → 429 `RATE_LIMITED`. In-process only (one instance) | unit `rate-limit.test.ts`; live probe: 12 agent runs → 10 × 200, 2 × 429 |
| Malformed ids | Every `[id]` route parameter must be a UUID (404 otherwise); Prisma "invalid id" and "not found" errors map to 404 rather than 500 | live probe: `/cases/not-a-uuid` → 404 |
| Oversized input / DoS | JSON bodies capped; imports 8 MB and 50k rows; simulation ≤5 seeds × 14 days, one at a time per tenant; plan ≤400 tasks; intelligence bodies ≤4 MB; outbound timeouts 8 s / 12 s / 120 s | code; API 413/409 |
| Malicious intelligence response | The web app validates every response with zod and re-validates CP-SAT plans against its own constraint checker before use; on failure it falls back to the TypeScript solver | code (`validateResult`) |
| Untrusted model artifacts | Logistic regression loads from JSON coefficients. The CatBoost candidate loads with CatBoost's native loader from the repo's own training output. No pickle | code |
| Prompt injection | No LLM is wired in. CSV text is never sent anywhere | — |
| Automation acting beyond a person's authority (shift agent) | The agent runs as the signed-in user and each tool declares its allowed roles; a disallowed tool is recorded as *Not permitted* and skipped. The registry has no tool to approve, count, correct, export, adjust inventory or close a case. Outputs are schema-validated before use. Proposals are drafts by the person who ran it, so proposer ≠ approver still holds. A re-plan is refused at approval (`PLAN_STALE`) if any count it would change has started or moved. Runs, non-read tool calls and outcomes are audited | integration `agent.test.ts`; E2E operator/client 403 and cross-site refusal |
| Audit tampering | `AuditEvent` has a trigger rejecting UPDATE and DELETE. The only exception is a transaction-local flag set by the demo reset script for the demo tenant. Append-only is not tamper-proof against a database superuser | integration "audit log is append-only" |
| Unsafe floor work | Live-aisle tasks without an approved window are never scheduled. Upper racks need a reach-truck qualified operator inside the access window. Safety confirmations gate the count. Defer-for-safety is always available | unit planner; scenario F |
| Secrets leakage | No `NEXT_PUBLIC_*` variables. `.env` is gitignored and written by setup with a random service token. `.env.example` has placeholders only. Logs carry request IDs, not bodies | secret scan (below) |

| Duplicate or concurrent agent runs | One run per tenant at a time (in-process lock). A `RUNNING` row left by a restart is closed as `FAILED`/`INTERRUPTED` with an audit event, so it cannot block later runs (the demo clock is frozen, so a time-based check would never expire) | integration: double click → one `AGENT_BUSY`; orphan closed and audited |
| Intelligence service down or hung | Readiness probe capped at 1.5 s and cached 15 s; calls skip straight to the deterministic fallback when it is unavailable; 8/12/120 s timeouts and a circuit breaker (3 failures → 30 s open) behind that; each fallback is logged as `intelligence_unavailable` | outage drills below |

## HTTP headers

A CSP is set on every response:
- `default-src 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `connect-src 'self'`.
- `'unsafe-inline'` scripts and styles are still allowed, which Next.js needs without nonces. This is a known weakness. `'unsafe-eval'` is allowed in development only.

Other headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera self only), and HSTS in production. `X-Powered-By` is removed.

## Checks run on 2026-12-11

- `npm audit --omit=dev` (apps/web) reports 4 high findings: `effect` and `deepmerge-ts`. They come only through `@prisma/client` → `prisma` CLI (peer) → `@prisma/config`, which loads at migrate or generate time on our own schema file. The built server bundle has no reference to them (0 hits in `.next-build/server`). The fix is Prisma 7 and is open.
- Full `npm audit` used to add dev-only Vitest 3 findings (`tinypool`, `@vitest/mocker`). Fixed by Vitest 5.1.2; full `npm audit` now reports only the 4 Prisma CLI findings.
- zod was upgraded 3.25 → 4.6.7 to clear a runtime finding.
- Secret scan: a regex search for Anthropic, AWS, GitHub and Slack tokens and private keys across the repo (excluding `node_modules`, `.venv`, build output, `.data`) found nothing.
- Python dependencies are pinned in `services/intelligence/requirements.lock.txt`. `pip-audit` (run from a throwaway virtualenv outside the repo) reports Starlette, Pillow and pytest advisories; see the Assessment for why they are not reachable here and what fixes them.

## Privacy

- Demo data is synthetic. Names are invented. No FLOW, IKEA or client data, logos or emblems.
- Fonts are local, and there are no runtime calls to external hosts.
- For real use: minimise personal data (operators appear only as names on tasks and audit rows), avoid performance profiling of individuals, agree retention, keep the database and intelligence service private, and review any cross-border processing under Saudi PDPL before an LLM is ever added.

## Deployment requirements not met by the local demo

HTTPS, managed private PostgreSQL with backups and restore drills, secret management, CSP nonces, a WAF or rate limiting at the edge, log shipping, monitoring and alerting, an incident runbook, and a penetration test.

## Assessment, 2026-12-11

Scope: the web app (Next.js API and pages), the private intelligence service, the shift agent, dependencies and the repository. Method: code review, dependency and secret scans, live HTTP probes against the running demo (synthetic tenant only), outage drills and timing measurements on this laptop (macOS arm64, 8 GB, `next dev`). This is a self-assessment, not a penetration test.

### Findings and what was done

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | High | Login rate limit keyed on the client-supplied `X-Forwarded-For`: rotating it reset the count (12 wrong passwords, never limited) | Fixed: per-email limit plus a proxy-trust switch; probe now limited |
| 2 | Medium | Unknown-email login verified against a malformed constant hash, a possible timing difference that reveals which emails exist | Fixed: real dummy Argon2id hash; measured 24 ms vs 23 ms |
| 3 | Medium | No throttling on expensive operations (solver, agent, reconciliation, predictions) | Fixed: per-user limits, 429 with the standard error shape |
| 4 | Medium | A hung (not refused) intelligence service held "Plan verification" for 12 s before falling back | Fixed: readiness gate; measured 1.6 s |
| 5 | Medium | Agent busy check used the frozen demo clock: a run interrupted by a restart would block the agent until a demo reset; two simultaneous clicks could both start | Fixed: per-tenant lock, orphaned runs closed and audited |
| 6 | Low | Non-UUID ids reached Prisma and returned 500 | Fixed: 404 |
| 7 | Low | `X-Forwarded-Host` trusted for the Origin check without a proxy | Fixed: only with `TRUST_PROXY=true` (browsers cannot send it cross-site without a failing preflight, so it was not exploitable) |
| 8 | Low | Login kept any previous session alive | Fixed: replaced on login |
| 9 | Critical (dev only) | Vitest 3 (`tinypool`, `@vitest/mocker`) | Fixed: Vitest 5.1.2, 61 tests pass |
| 10 | High (build time) | Prisma CLI chain: `effect`, `deepmerge-ts` via `@prisma/config` | Open: needs Prisma 7 (breaking). Loaded at migrate/generate on our own schema only; not in the server bundle |
| 11 | Medium (not reachable) | Python: Starlette 0.46.2 (7 advisories), Pillow 11.3.0 (12 advisories), pytest 8.3.5 | Accepted for the demo: the service binds 127.0.0.1, needs the bearer token, and uses no forms, file or static responses, class endpoints or `request.url` for decisions; Pillow is only pulled in by matplotlib via CatBoost and never opens an image. Fixed versions need Python 3.10+; upgrade with the interpreter before any deployment |
| 12 | Low | Python body cap checks `Content-Length` only (a chunked body skips it); pydantic list bounds still apply | Open |
| 13 | Low | CSP allows `'unsafe-inline'` scripts | Open (needs nonces) |

No raw HTML injection (`dangerouslySetInnerHTML`), no dynamic raw SQL (one static statement in the seed script), no `eval`. The only outbound server request goes to the configured intelligence URL, so there is no user-controlled SSRF surface. Secret scan of the working tree and all git history: 0 hits; no `.env`, key or certificate file is tracked; no `NEXT_PUBLIC_*` variables.

### AI and agent

- No language model is called anywhere, so there is no prompt-injection path and no inference cost: API spend is 0. CSV text is parsed as data and never sent to a model.
- The shift agent is a fixed playbook over a typed tool registry. Each tool declares its roles and is checked against the signed-in user's role; inputs and outputs are zod-validated; the registry has no approve, count, correct, export, inventory or case-closing tool. Probes: floor operator, client viewer and tenant admin → 403.
- Solver output from the Python service is schema-validated and re-checked against the web app's own constraint checker before use; a bad or missing answer falls back to the TypeScript solver.

### Outage drills

| Condition | Result |
|---|---|
| Intelligence service stopped | All 8 main pages 200 (≤ 223 ms); deterministic plan 200 via the TypeScript fallback; agent run `PROPOSED`; prediction refresh 503 `INTELLIGENCE_UNAVAILABLE` with "Rules-based planning still works"; circuit opened after 3 failures, each logged |
| Intelligence service hung (accepts, never answers) | First page 1.6 s (readiness timeout), then normal; plan 1.6 s (was 12.1 s before fix 4); agent 0.3 s |

### Measurements (`next dev`, warm, n=10 unless noted)

- Pages p50/p95: control tower 86/127 ms, reconciliation 64/69, orders 98/130, plan 42/46, agent 45/49, risk 55/58.
- API reads p50: 6–10 ms (p95 ≤ 17 ms).
- CP-SAT plan: 87 ms (rules weights), 93 ms (model weights), n=4. Shift agent run with two CP-SAT solves: 288 ms. Model scoring of 86 positions: 314 ms.
- Client JavaScript, production build: 25 chunks, 901 KB raw, 262 KB gzip for all routes together; largest chunk (framework) 70 KB gzip.

### Saudi PDPL, NCA and sector rules

Nothing here claims compliance; it has not been verified by a qualified reviewer. What the prototype does that is relevant: synthetic data only; operators appear only as names on tasks and audit rows; tenant isolation from the session; least-privilege roles with segregation of duties; an append-only audit trail; no third-party or cross-border processing (no external calls, local fonts, no LLM). Before real data: a PDPL review covering lawful basis, notice, retention, data-subject rights, breach notification and any cross-border transfer; mapping the deployment against the NCA Essential Cybersecurity Controls (ECC) and, if hosted in a cloud, the Cloud Cybersecurity Controls (CCC); a data processing agreement with the client; and an independent penetration test. [TO CONFIRM with the client's compliance team which controls apply.]

### Still open before production

Shared-store or edge rate limiting and a database lock for the agent (for more than one instance), CSP nonces, Prisma 7, Python 3.10+ with upgraded Starlette and Pillow, HTTPS and HSTS at the edge, managed PostgreSQL with backups and restore drills, secret management, log shipping with alerts on `intelligence_unavailable` and 5xx, and an independent penetration test.


## Hosted demo (Netlify), 2026-12-11

- **Reset route** `POST /api/v1/demo/reset`:
  - off unless `DEMO_MODE=true` and `DEMO_RESET_TOKEN` (32+ chars) is set; otherwise it returns 404;
  - bearer token compared in constant time; without it, 401;
  - not reachable through a session, so no role, admin included, can trigger it;
  - one reset at a time;
  - deletes and recreates only the demo tenant.
- **Secrets:**
  - `DEMO_RESET_TOKEN` is a Netlify secret in the production context, and locally sits in the git-ignored `.netlify/demo-reset-token` (mode 600).
  - The build moves `apps/web/.env` aside, because `next build` would otherwise copy the laptop's database URL and intelligence token into the function bundle. This was caught on the first Netlify deploy and fixed before the site was seeded.
  - Netlify Database credentials are injected by Netlify and never printed or stored in the repo.
- **Exposure:** only the Next build is uploaded. Repo documents, fixtures, `.env` and the Prisma schema return 404 on the site.
- **Weaker on serverless:** the in-process rate limits and the agent run lock apply per function instance. This was accepted because the data is synthetic.
- **Public by choice:** the team's default Netlify login requirement was switched off for this one site, at the owner's request, for a public demo link.
