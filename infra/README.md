# infra — container stack (UNTESTED)

Written to the brief's deployment shape but **never run**: the build machine has no Docker. Treat it as a starting point that needs a smoke test.

Known gaps to check on first run:
- The seed script reads fixtures relative to the repo (`../../fixtures/demo`); inside the image they are copied to `/fixtures/demo`, so the path may need an env override.
- `python:3.11-slim` vs the 3.9 used locally: pins in `requirements.lock.txt` must resolve on 3.11.
- The web image runs `prisma migrate deploy` at start; run the seed once with `docker compose exec web npx tsx scripts/seed.ts --reset`.

```bash
TALAFI_PG_PASSWORD=$(openssl rand -hex 16) INTELLIGENCE_TOKEN=$(openssl rand -hex 24) docker compose -f infra/docker-compose.yml up --build
```

For anything public: HTTPS in front, `DEMO_MODE=false` (or an isolated demo deployment), managed PostgreSQL with backups, secrets from a secret store, and no published database or intelligence ports.
