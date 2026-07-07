# Deploying izone-mono with Docker Compose

This guide takes the monorepo from source to a running production container:
one Node process that serves both the SSR site and `/api/*` on a single port,
plus Postgres and one-shot migrations, all orchestrated by Docker Compose.

The existing `docker-compose.yml` at the repo root is **dev infrastructure
only** (Postgres on host port 5436 + Adminer). Production deployment uses the
new files described below — the dev compose file stays as-is.

## How production serving works (why one container is enough)

`npm run build` produces three artifacts, and the API finds the other two by
**relative path**, so the monorepo layout must be preserved inside the image:

```
apps/api/dist/server.js          ← the process you run (Express)
apps/web/dist/client/            ← browser bundle (served as static assets)
apps/web/dist/server/entry-server.js  ← SSR render module
packages/shared/dist/            ← shared Zod schemas (imported by the API)
```

At boot with `NODE_ENV=production`, the API serves `dist/client` with
long-lived caches, streams SSR HTML for every non-`/api` route, and answers
`/api/*` itself. One process, one port (default 3000).

Two more paths are resolved **from the process working directory**, which is
why the container's `WORKDIR` must be `/app/apps/api`:

- Migrations: `dist/db/migrate.js` reads `./drizzle/*.sql`
- Uploads: `STORAGE_LOCAL_PATH` (default `./uploads`) — needs a volume

## Prerequisites

- Docker Engine 24+ with the Compose plugin on the deploy host
- The repo checked out on that host (or a CI pipeline that builds the image)
- Decide where Postgres lives — see [Database options](#database-options)

> **Shared-database warning:** this project shares its Postgres database with
> a Prisma app; all izone tables live in the **`izone_site` schema**. If
> production also shares a DB, use the external-database option and keep
> `?schema=izone_site` in `DATABASE_URL`. Drizzle migrations in
> `apps/api/drizzle/` only touch `izone_site` — never let the Prisma app and
> this app manage the same schema.

## Step 1 — Create the deployment files

Three new files at the repo root.

### 1a. `.dockerignore`

Keeps the build context small and secrets out of the image:

```
node_modules
**/node_modules
**/dist
.git
.env
.env.*
!.env.example
apps/api/uploads
docs
.DS_Store
```

### 1b. `Dockerfile`

Multi-stage: build everything with dev dependencies, then ship a slim runtime
image with production dependencies only.

```dockerfile
# ── Stage 1: build ───────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

# Install with only the manifests first so Docker caches the npm ci layer.
# .npmrc is required (legacy-peer-deps for react-helmet-async + React 19).
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci

# Vite inlines VITE_* vars into the client bundle at BUILD time.
ARG VITE_PUBLIC_API_URL=/api
ARG VITE_GOOGLE_MAPS_API_KEY=
ENV VITE_PUBLIC_API_URL=$VITE_PUBLIC_API_URL \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY

# Build in the enforced order: shared → web → api
COPY . .
RUN npm run build

# Drop dev dependencies; keep the workspace symlinks intact.
RUN npm ci --omit=dev

# ── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Preserve the monorepo layout — apps/api/dist resolves ../../web/dist and
# imports @izone/shared through the root node_modules symlink.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/drizzle ./apps/api/drizzle
COPY --from=build /app/apps/api/package.json ./apps/api/package.json

# cwd matters: migrations read ./drizzle, uploads write ./uploads
WORKDIR /app/apps/api
RUN mkdir -p uploads && chown -R node:node uploads
USER node

EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### 1c. `docker-compose.prod.yml`

```yaml
services:
  postgres:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_DB: izone
      POSTGRES_USER: izone
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set in .env.production}
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U izone -d izone']
      interval: 10s
      timeout: 5s
      retries: 5
    # No ports: — the app reaches it on the compose network. Uncomment to
    # inspect from the host:
    # ports:
    #   - '5437:5432'

  migrate:
    build:
      context: .
      args:
        VITE_PUBLIC_API_URL: /api
        VITE_GOOGLE_MAPS_API_KEY: ${VITE_GOOGLE_MAPS_API_KEY:-}
    image: izone-app
    command: ['node', 'dist/db/migrate.js']
    env_file: .env.production
    restart: 'no'
    depends_on:
      postgres:
        condition: service_healthy

  app:
    image: izone-app
    restart: unless-stopped
    env_file: .env.production
    ports:
      - '3000:3000'
    volumes:
      - uploads:/app/apps/api/uploads
    depends_on:
      migrate:
        condition: service_completed_successfully
    healthcheck:
      test: ['CMD', 'wget', '-qO-', 'http://localhost:3000/api/healthz']
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 15s

volumes:
  postgres-data:
  uploads:
```

Boot order is enforced: Postgres must be healthy → migrations must exit 0 →
the app starts. A failed migration blocks the deploy instead of booting a
broken app.

## Step 2 — Create `.env.production`

Never reuse dev secrets. Generate fresh ones:

```bash
openssl rand -hex 64   # JWT_ACCESS_SECRET
openssl rand -hex 64   # JWT_REFRESH_SECRET
openssl rand -hex 32   # MESSAGE_ENCRYPTION_KEY (exactly 64 hex chars)
openssl rand -hex 16   # POSTGRES_PASSWORD
```

`.env.production` (git-ignored — `.env.*` is already in `.gitignore` and
`.dockerignore`):

```bash
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

# Compose-managed Postgres: host is the service name on the compose network.
POSTGRES_PASSWORD=<from openssl above>
DATABASE_URL=postgresql://izone:<POSTGRES_PASSWORD>@postgres:5432/izone?schema=izone_site

JWT_ACCESS_SECRET=<64-char hex>
JWT_REFRESH_SECRET=<different 64-char hex>
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d
MESSAGE_ENCRYPTION_KEY=<64-char hex>

# The real public origin — used for CORS, cookies, redirects.
PUBLIC_ORIGIN=https://yoursite.com
COOKIE_SAMESITE=lax

STORAGE_DRIVER=local
STORAGE_LOCAL_PATH=./uploads

SEED_ADMIN_EMAIL=admin@yoursite.com
SEED_ADMIN_PASSWORD=<strong password>
SEED_ADMIN_NAME="Site Administrator"

# Build-time only (read by compose as a build arg, not by the server):
VITE_GOOGLE_MAPS_API_KEY=<publishable key, referrer-restricted>
```

The API validates env at boot and **refuses to start** if either JWT secret is
under 32 chars or `MESSAGE_ENCRYPTION_KEY` is malformed — a typo here fails
fast and loud in `docker compose logs app`.

## Step 3 — Build, migrate, seed, run

```bash
# Build the image (runs shared → web → api inside Docker)
docker compose -f docker-compose.prod.yml build

# Start everything: postgres → migrations → app
docker compose -f docker-compose.prod.yml up -d

# Watch it come up
docker compose -f docker-compose.prod.yml logs -f app

# One-time: seed the super-admin (idempotent upsert from SEED_ADMIN_*)
docker compose -f docker-compose.prod.yml run --rm migrate node dist/db/seed.js
```

Verify:

```bash
curl -fsS http://localhost:3000/api/healthz   # checks the DB connection too
curl -fsS http://localhost:3000/api/readyz
curl -s http://localhost:3000/ | head -c 200  # SSR HTML, not a JSON error
```

## Redeploying a new version

```bash
git pull
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

`up -d` re-runs the `migrate` service before replacing `app`, so committed
schema changes apply automatically. Migrations are **generated in dev**
(`npm run db:generate -w @izone/api`), committed to `apps/api/drizzle/`, and
only ever **applied** in production — never run `db:generate` against prod.

## Database options

**Compose-managed Postgres (above)** — self-contained, good for a
single-server deploy. Data lives in the `postgres-data` volume.

**External / shared Postgres** — required if prod shares the DB with the
Prisma app. Delete the `postgres` service and its volume from
`docker-compose.prod.yml`, remove both `depends_on` blocks that reference it,
and point `DATABASE_URL` at the real host, keeping the schema param:

```bash
DATABASE_URL=postgresql://user:pass@db.internal:5432/izone?schema=izone_site
```

(If the DB runs on the Docker host itself, use `host.docker.internal` as the
hostname.) The `migrate` service still runs and still only manages tables in
`izone_site` — the Prisma-style `?schema=` param is stripped before
connecting and honored by Drizzle's schema config.

## Reverse proxy & TLS

Run the container behind a TLS-terminating proxy; the app already sets
`trust proxy` so client IPs and rate limiting work. Minimal Caddy example:

```
yoursite.com {
    reverse_proxy localhost:3000
}
```

With Nginx, proxy to `localhost:3000` and forward `Host`,
`X-Forwarded-For`, and `X-Forwarded-Proto`. Then set
`PUBLIC_ORIGIN=https://yoursite.com` and keep `COOKIE_SAMESITE=lax` — the
monolith serves the site and API from one origin, so cross-site cookies are
never needed.

## Operations cheat-sheet

```bash
# Logs
docker compose -f docker-compose.prod.yml logs -f app

# Restart just the app
docker compose -f docker-compose.prod.yml restart app

# Re-run migrations manually
docker compose -f docker-compose.prod.yml run --rm migrate

# psql into the compose-managed DB
docker compose -f docker-compose.prod.yml exec postgres psql -U izone izone

# Backup / restore (compose-managed DB)
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U izone --schema=izone_site izone > backup-$(date +%F).sql
docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U izone izone < backup-2026-07-07.sql

# Tear down (keeps volumes; add -v to also delete DB data and uploads)
docker compose -f docker-compose.prod.yml down
```

## Gotchas

1. **`VITE_*` vars are baked in at build time.** Changing
   `VITE_GOOGLE_MAPS_API_KEY` or `VITE_PUBLIC_API_URL` requires an image
   rebuild — restarting the container does nothing.
2. **`.npmrc` must reach the image.** The `legacy-peer-deps=true` line is what
   lets `npm ci` succeed with React 19 + react-helmet-async. It's copied
   alongside the lockfile in the Dockerfile — don't dockerignore it.
3. **Working directory is load-bearing.** `dist/db/migrate.js` looks for
   `./drizzle` and uploads land in `./uploads`, both relative to
   `/app/apps/api`. If you change `WORKDIR`, both silently break.
4. **Uploads need the volume.** Without the `uploads:` volume, user-uploaded
   files vanish on every redeploy.
5. **Seeding is manual and one-time.** Migrations run on every `up`; the admin
   seed does not — run it once after first deploy (Step 3).
6. **Dev vs prod compose don't mix.** Local dev keeps using the root
   `docker-compose.yml` (Postgres on 5436 + Adminer) with `npm run dev` on the
   host. The prod file is a separate stack; running both on one machine is
   fine — they share no ports or volumes.
