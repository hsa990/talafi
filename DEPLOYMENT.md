# Deployment

**Supported target: one laptop or VM, run locally.** This is what the competition demo uses and what is verified. A container stack exists in `infra/` but has never been run (no Docker on the build machine). Nothing has been deployed publicly, and no paid service is used.

## Architecture

```
browser ──http──▶ Next.js 16 (web, :3000)  ──Prisma──▶ PostgreSQL 17 (:54329, embedded, .data/pg)
                     │  pages + /api/v1 + /api/health
                     └──bearer token, 127.0.0.1──▶ FastAPI intelligence (:8008): model scoring, CP-SAT planner, simulator
```

- The web app owns all data, auth, tenancy and audit. The intelligence service is stateless and private, and **optional**: without it, planning and the shift agent use the built-in TypeScript solver (labelled as a fallback), and saved predictions still show.
- There are no external integrations. ERP and WMS data arrive as CSV imports; source acknowledgment is simulated and labelled; there is no LLM.
- Storage: PostgreSQL only. Imports are stored as rows, not files.

## Run modes

| Mode | Command | Use |
|---|---|---|
| First setup | `npm run setup` | Installs pinned dependencies, writes the `.env` files with a random service token, migrates, trains the model if missing, seeds |
| **Production build (demo)** | `npm start` | PostgreSQL + intelligence + `next build` (into `apps/web/.next-build`, rebuilt only when the commit or code changes) + `next start`. `PORT=3100 npm start` runs beside a dev server |
| Development | `npm run dev` | Hot reload. Also the fallback if a production build ever fails |
| Pre-demo rehearsal | `npm run demo:check` | See `DEMO_GUIDE.md`. Works against either mode (`TALAFI_URL=http://localhost:3100` for another port) |
| Reset demo data | `npm run demo:reset` | Rebuilds only the synthetic demo tenant; business clock back to 08:00 |

Requirements: macOS or Linux, Node 22+ (tested on 26), Python 3.9+ (tested on 3.9.6), about 1.5 GB disk. No Docker or system PostgreSQL. 8 GB RAM is enough: everything above ran together on an 8 GB laptop.

## Environment variables

`npm run setup` writes `apps/web/.env` and `services/intelligence/.env` (mode 600). `.env.example` has placeholders only. Nothing is `NEXT_PUBLIC_*`.

| Variable | Where | Default / example | Purpose |
|---|---|---|---|
| `DATABASE_URL` | web | `postgresql://talafi:…@127.0.0.1:54329/talafi` | Main database (`talafi_test` is used by integration tests) |
| `INTELLIGENCE_URL` | web | `http://127.0.0.1:8008` | Private intelligence service |
| `INTELLIGENCE_TOKEN` | web and intelligence | random, from setup | Shared bearer secret; must match on both sides |
| `DEMO_MODE` | web | `true` | Enables passwordless demo sign-in into the synthetic tenant only. **`false` for anything public** |
| `COOKIE_SECURE` | web | `false` from `npm start`; otherwise true in production | Session cookie `Secure` flag. **`true` whenever HTTPS is in front** |
| `TRUST_PROXY` | web | `false` | Trust `X-Forwarded-For` and `X-Forwarded-Host` only behind a proxy you control |
| `PORT` | `npm start` | `3000` | Web port |
| `NEXT_DIST_DIR` | build | `.next` (`.next-build` from `npm start`) | Keeps production and dev builds apart |
| `TALAFI_COMMIT` | web | set by `npm start` | Reported by `/api/health` |
| `TALAFI_PG_PORT`, `TALAFI_PG_PASSWORD` | `scripts/db.mjs` | `54329`, local default | Embedded PostgreSQL |
| `TALAFI_MODEL_VERSION` | intelligence | `talafi-predict-v1` | Model directory to load |
| `TALAFI_URL` | scripts | `http://localhost:3000` | Target for `demo:check` and `scenario-disruption.mjs` |
| `E2E_URL` | Playwright | unset (starts `next dev`) | Run the browser suite against a running server |

## Database

- **Migrations:** `apps/web/prisma/migrations`. They include check constraints (for example, proposer ≠ approver) and the append-only audit trigger. Apply them with `npm --prefix apps/web run db:deploy`; `setup` does this for both databases.
- **Seeding:** `npm run demo:reset` (`apps/web/scripts/seed.ts --reset`). It is deterministic: the same fixtures (`fixtures/demo`), the same business clock and the same figures on every reset, verified by `demo:check` over 3 consecutive resets. It deletes and rebuilds **only** the demo tenant, using a transaction-local flag that lets it purge that tenant's audit rows.
- **Demo accounts:** seeded with the tenant (7 people, listed in `DEMO_GUIDE.md`). Demo sessions are server-side, last 12 h, and exist only with `DEMO_MODE=true`.

## Health checks and monitoring

- `GET /api/health` (unauthenticated; states only, no data):

  ```json
  {"status":"ok","database":"ok","demoTenant":"present","intelligence":"ready","planner":"cpsat","demoMode":true,"commit":"a548f65","checkedInMs":1}
  ```

  - `ok`: database up, demo tenant present when in demo mode, model service ready.
  - `degraded`: the core works but the planner is in fallback, or the demo tenant is missing. HTTP 200.
  - `down`: the database is unreachable. HTTP 503. Verified by stopping PostgreSQL.
- Intelligence service: `GET http://127.0.0.1:8008/health` and `/ready`.
- **Logs:** JSON lines on stdout with a `requestId` (echoed in the `x-request-id` header and in every error body). Events:
  - `error`: unhandled, returned as 500 `INTERNAL`;
  - `slow_request`: over 1.5 s;
  - `intelligence_unavailable`: each fallback, with reason and circuit state.
- **Alerting** is not set up (no log shipping on a laptop). For a hosted pilot, alert on `down`, any 5xx, and repeated `intelligence_unavailable`.

## Backup and restore

All demo data is synthetic and rebuilt exactly by `npm run demo:reset`; that is the primary recovery path. For data you add yourself:

```bash
npm run db:backup
```

```bash
npm run db:restore -- backups/pg-<timestamp>.tar.gz
```

- These are cold snapshots of `.data/pg`, so stop PostgreSQL first (Ctrl+C the `npm start` or `npm run dev` terminal). A running server is refused.
- Restore keeps the previous directory as `.data/pg.before-restore-<ts>`. `backups/` is git-ignored.
- Verified on 2026-12-11: a backup (52 MB) and a restore, after which both web servers reconnected without a restart and health returned `ok`.
- `embedded-postgres` ships no `pg_dump`. A hosted deployment should use the provider's managed backups and point-in-time recovery, with a tested restore drill.

## Rollback

- **Code:** every release is a commit on `main` (`git log --oneline`). To roll back:
  1. `git checkout <commit>`;
  2. `npm start` (it rebuilds because the commit changed);
  3. `npm run demo:check`.

  Commits from this release cycle:

  | Commit | Contents |
  |---|---|
  | `6007e18` | Shift agent |
  | `220e6a7` | UI refinement and Arabic PDF |
  | `a548f65` | Security hardening |
  | (this one) | Release tooling |

- **Schema:** migrations are forward-only. Rolling back across a migration needs the matching database snapshot, or a fresh `npm run setup` plus reseed for the demo.
- **Data:** `npm run demo:reset` for the demo tenant; `db:restore` for anything else.

## Local fallback ladder (live demo)

1. `npm start`: the production build.
2. If the build fails: `npm run dev`. Same data, hot reload.
3. If Python fails: keep going. The planner and agent fall back and are labelled (`DEMO_GUIDE.md` §5 has the fallback figures).
4. If the laptop fails: `artifacts/screenshots/` (30 PNGs, EN and AR), `docs/solution-ar/talafi-solution-ar.pdf` and `PRESENTATION_FACTS.md`.

## Container host (untested)

`infra/docker-compose.yml` runs db, intelligence and web. It uses non-root images, keeps database and intelligence on a private network, publishes web only on 127.0.0.1, and has health checks for all three. The known gaps are in `infra/README.md`. Smoke-test it before relying on it.

## Before any public or pilot deployment

Not done; each item needs authorization and, where relevant, budget:
- HTTPS with `COOKIE_SECURE=true`;
- `DEMO_MODE=false`, or an isolated demo-only deployment;
- managed private PostgreSQL with backups and point-in-time recovery;
- secrets from a secret store;
- shared-store or edge rate limiting and a database lock for the agent (both are in-process today, which is fine for one instance);
- CSP nonces;
- Prisma 7;
- Python 3.10+ with upgraded Starlette and Pillow;
- log shipping and alerts;
- a PDPL and NCA ECC review;
- an independent penetration test.

Details are in `docs/security.md`.
