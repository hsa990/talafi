# Security, privacy and safety

This is a prototype hardened for a local demo on synthetic data. It is **not** certified, audited or production-ready, and nothing here claims compliance with PDPL or any standard.

## Threat model and controls

| Threat | Control | Verified by |
|---|---|---|
| Cross-tenant or cross-client read/write | Tenant, site and client come from the server session only. Every query filters by `tenantId`. Client viewers are restricted to their `clientId`. Other tenants' IDs return 404 | integration "tenant isolation"; E2E tampered role/tenant body |
| Operator learns the expected quantity (breaks the blind count) | Field APIs and pages never select book, ERP or WMS quantities. The count response is `{status,countId,replayed}` | integration + E2E key scan of API JSON and page HTML |
| Forged approval, self-approval, admin bypass | Role and segregation checks in services. DB check `approvedById <> proposedById`. Plan approver ≠ proposer. Report decider ≠ reporter. Tenant admin has no approval transitions | integration; E2E `SELF_APPROVAL_FORBIDDEN`, admin 403 |
| CSRF | SameSite=Lax cookie, plus an exact `Origin` = host check on every mutating route | E2E cross-site POST → 403 `CSRF` |
| Session theft or forgery | 32-byte random token; only its SHA-256 is stored; HttpOnly; Secure in production; expiry; logout destroys the session | E2E forged cookie → 401 |
| Credential stuffing | Argon2id (`@node-rs/argon2`, 19 MiB, t=2); 8 failed attempts per key per 15 minutes → 429; generic error text | code review |
| Stale or concurrent updates | Optimistic `version` on cases, tasks and plans; 409 `STALE_VERSION` | E2E stale version; unit tests |
| Duplicate imports and replayed counts | File checksum dedupe; unique source event IDs; idempotency keys bound to user and tenant | integration duplicate batch, scenario B replay |
| CSV formula injection | Text cells starting `= + - @ \t \r` are prefixed with `'` on export (plain numbers such as `-5` are kept); imports are parsed as data and never evaluated | `csv.test.ts` |
| Oversized input / DoS | JSON bodies capped; imports 8 MB and 50k rows; simulation ≤5 seeds × 14 days, one at a time per tenant; plan ≤400 tasks; intelligence bodies ≤4 MB; outbound timeouts 8 s / 12 s / 120 s | code; API 413/409 |
| Malicious intelligence response | The web app validates every response with zod and re-validates CP-SAT plans against its own constraint checker before use; on failure it falls back to the TypeScript solver | code (`validateResult`) |
| Untrusted model artifacts | Logistic regression loads from JSON coefficients. The CatBoost candidate loads with CatBoost's native loader from the repo's own training output. No pickle | code |
| Prompt injection | No LLM is wired in. CSV text is never sent anywhere | — |
| Automation acting beyond a person's authority (shift agent) | The agent runs as the signed-in user and each tool declares its allowed roles; a disallowed tool is recorded as *Not permitted* and skipped. The registry has no tool to approve, count, correct, export, adjust inventory or close a case. Outputs are schema-validated before use. Proposals are drafts by the person who ran it, so proposer ≠ approver still holds. A re-plan is refused at approval (`PLAN_STALE`) if any count it would change has started or moved. Runs, non-read tool calls and outcomes are audited | integration `agent.test.ts`; E2E operator/client 403 and cross-site refusal |
| Audit tampering | `AuditEvent` has a trigger rejecting UPDATE and DELETE. The only exception is a transaction-local flag set by the demo reset script for the demo tenant. Append-only is not tamper-proof against a database superuser | integration "audit log is append-only" |
| Unsafe floor work | Live-aisle tasks without an approved window are never scheduled. Upper racks need a reach-truck qualified operator inside the access window. Safety confirmations gate the count. Defer-for-safety is always available | unit planner; scenario F |
| Secrets leakage | No `NEXT_PUBLIC_*` variables. `.env` is gitignored and written by setup with a random service token. `.env.example` has placeholders only. Logs carry request IDs, not bodies | secret scan (below) |

## HTTP headers

A CSP is set on every response:
- `default-src 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `connect-src 'self'`.
- `'unsafe-inline'` scripts and styles are still allowed, which Next.js needs without nonces. This is a known weakness. `'unsafe-eval'` is allowed in development only.

Other headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera self only), and HSTS in production. `X-Powered-By` is removed.

## Checks run on 2026-12-11

- `npm audit --omit=dev` (apps/web) reports 4 high findings: `effect` and `deepmerge-ts`. They come only through `@prisma/client` → `prisma` CLI (peer) → `@prisma/config`, which loads at migrate or generate time on our own schema file. The built server bundle has no reference to them (0 hits in `.next-build/server`). The fix is Prisma 7 and is open.
- Full `npm audit` adds dev-only Vitest 3 findings (`tinypool`, `@vitest/mocker`; fix is Vitest 5). It runs only locally on the repository's own tests.
- zod was upgraded 3.25 → 4.6.7 to clear a runtime finding.
- Secret scan: a regex search for Anthropic, AWS, GitHub and Slack tokens and private keys across the repo (excluding `node_modules`, `.venv`, build output, `.data`) found nothing.
- Python dependencies are pinned in `services/intelligence/requirements.lock.txt`. No pip-audit was run because it is not installed and installing it would be a new network dependency. This is still to do.

## Privacy

- Demo data is synthetic. Names are invented. No FLOW, IKEA or client data, logos or emblems.
- Fonts are local, and there are no runtime calls to external hosts.
- For real use: minimise personal data (operators appear only as names on tasks and audit rows), avoid performance profiling of individuals, agree retention, keep the database and intelligence service private, and review any cross-border processing under Saudi PDPL before an LLM is ever added.

## Deployment requirements not met by the local demo

HTTPS, managed private PostgreSQL with backups and restore drills, secret management, CSP nonces, a WAF or rate limiting at the edge, log shipping, monitoring and alerting, an incident runbook, and a penetration test.
