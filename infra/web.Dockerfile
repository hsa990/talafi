# UNTESTED. Multi-stage production image for apps/web; runs as a non-root user.
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY apps/web/ ./
RUN npx prisma generate && npx next build

FROM node:22-bookworm-slim AS run
ENV NODE_ENV=production
WORKDIR /app
RUN useradd --uid 10001 --create-home talafi
COPY --from=build --chown=talafi /app ./
COPY --chown=talafi fixtures/demo /fixtures/demo
COPY --chown=talafi artifacts/lab /artifacts/lab
USER talafi
EXPOSE 3000
# Apply migrations, then serve. Seed separately: docker compose exec web npx tsx scripts/seed.ts --reset
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start --port 3000 --hostname 0.0.0.0"]
