# Deploying izone-mono with Docker Compose

Production deployment is fully wired into the repo (merged from
`deploy/docker-compose`). One `docker-compose.yml` at the root runs the whole
stack:

| Service    | Image                   | Role                                                                                                                                       |
| ---------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `postgres` | `postgres:16`           | Database. Host port 5436 → 5432 (for host tools; the app talks over the compose network).                                                  |
| `app`      | built from `Dockerfile` | One Node process: SSR site + `/api/*` on port 3000 (internal only). Auto-runs migrations + admin seed on start via `docker-entrypoint.sh`. |
| `nginx`    | `nginx:alpine`          | TLS termination on 80/443 with a self-signed cert (IP-only deploy), proxies to `app:3000`. Config: `deploy/nginx.conf`.                    |
| `adminer`  | `adminer:latest`        | DB browser on 8080. **Off by default** — behind the `tools` profile.                                                                       |

## First deploy (fresh server)

```bash
git clone <repo> && cd izone-mono

# 1. Environment — use the PRODUCTION template, not .env.example:
cp .env.production.example .env
# Replace every <REPLACE_*>:
#   openssl rand -hex 64   → JWT_ACCESS_SECRET, JWT_REFRESH_SECRET (different!)
#   openssl rand -hex 32   → MESSAGE_ENCRYPTION_KEY (exactly 64 hex chars)
#   strong values          → POSTGRES_PASSWORD, SEED_ADMIN_PASSWORD
#   PUBLIC_ORIGIN          → https://<server-ip-or-domain> (must match how users reach it)

# 2. Deploy — generates the self-signed cert, builds, brings everything up:
SERVER_IP=<your-ip> ./deploy.sh
```

That's the whole first deploy. `deploy.sh`:

1. Verifies `.env` exists.
2. Generates a self-signed TLS cert for `SERVER_IP` into `deploy/ssl/`
   (once; default IP is `15.204.112.146`).
3. `docker compose up -d --build --remove-orphans`.
4. Smoke-tests `https://localhost/api/healthz` and prints the verdict.

On boot the `app` container itself applies migrations
(`node dist/db/migrate.js` from `/app/apps/api`, reading `./drizzle/*.sql`)
and seeds the super-admin (idempotent, only if `SEED_ADMIN_EMAIL` is set),
then starts `node dist/server.js`. A failed migration stops the container —
check `docker compose logs app`.

## Redeploying an update

```bash
./deploy.sh --pull        # git pull --ff-only, rebuild, roll the stack
./deploy.sh --logs        # same, then tail app logs
```

Migrations re-apply automatically on every container start. They are
**generated in dev** (`npm run db:generate -w @izone/api`), committed to
`apps/api/drizzle/`, and only ever **applied** in production — never run
`db:generate` against prod.

## How the pieces fit

- **Build** (`Dockerfile`, stage 1): `npm ci` (needs `.npmrc` for the React 19
  `legacy-peer-deps` install), then the root `npm run build` in the enforced
  order shared → web → api. `VITE_PUBLIC_API_URL` and
  `VITE_GOOGLE_MAPS_API_KEY` are **baked into the client bundle here** — they
  come from `.env` via compose build args, and changing them requires a
  rebuild, not a restart.
- **Runtime** (stage 2): the built workspace is copied wholesale;
  `docker-entrypoint.sh` cds to `/app/apps/api` so the relative `./drizzle`
  and `./uploads` paths resolve. Uploads persist in the `uploads-data` volume.
- **Database URL**: compose overrides the app's `DATABASE_URL` to
  `postgres:5432` on the internal network, always with `?schema=izone_site`.
  The `DATABASE_URL` in `.env` (localhost:5436) is only for host-side tools
  like `db:studio` and `psql`.
- **TLS/cookies**: nginx redirects 80→443 and forwards `X-Forwarded-Proto`;
  the app has `trust proxy` on, so `secure` auth cookies and per-IP rate
  limiting work. `COOKIE_SAMESITE=lax` is correct for this single-origin
  monolith.

> **Shared-database note:** this project keeps all tables in the
> **`izone_site`** Postgres schema because the database is shared with a
> Prisma app. If production points at a shared DB instead of the bundled
> `postgres` container, set the app's `DATABASE_URL` accordingly (keep
> `?schema=izone_site`) and remove the `postgres` service + `depends_on` —
> Drizzle migrations only touch `izone_site`.

## Verify a deploy

```bash
docker compose ps
docker compose logs -f app
curl -k https://localhost/api/healthz     # checks the DB connection too
curl -k https://localhost/api/readyz
curl -ks https://localhost/ | head -c 200 # SSR HTML, not a JSON error
```

## Operations cheat-sheet

```bash
docker compose logs -f app                       # app logs
docker compose restart app                       # restart just the app
docker compose --profile tools up -d adminer     # start Adminer on :8080
docker compose exec postgres psql -U izone izone # psql into the DB

# Backup / restore (izone_site schema only)
docker compose exec postgres pg_dump -U izone --schema=izone_site izone \
  > backup-$(date +%F).sql
docker compose exec -T postgres psql -U izone izone < backup-2026-07-07.sql

# Tear down (keeps volumes; add -v to ALSO DELETE db data and uploads)
docker compose down
```

## Local development still works

The same `docker-compose.yml` serves dev — just don't start the whole stack:

```bash
docker compose up -d postgres     # DB only (5436) — then `npm run dev` on the host
docker compose --profile tools up -d adminer   # optional DB browser
```

A bare `docker compose up -d` on a dev machine would build and run the full
production stack (app + nginx on 80/443) — usually not what you want locally.

## Gotchas

1. **Use `.env.production.example` as the template**, not `.env.example`
   (that one is for host-side dev). `deploy.sh`'s preflight message mentions
   `.env.example` — follow this doc instead.
2. **`POSTGRES_PASSWORD` only applies on first init.** The password is set
   when the `postgres-data` volume is created. Changing it in `.env` later
   does nothing until you `ALTER USER` in psql (or wipe the volume —
   destroys data).
3. **`VITE_*` values are build-time.** New Maps key or API URL → rebuild the
   image (`./deploy.sh`), a restart won't pick them up.
4. **Self-signed cert = browser warning.** Expected for an IP-only deploy.
   Moving to a domain: get a real cert (Let's Encrypt), drop it into
   `deploy/ssl/` as `izone.crt`/`izone.key`, update `PUBLIC_ORIGIN`, rebuild
   nothing — just `docker compose restart nginx`.
5. **Seed failures don't stop the boot.** The entrypoint logs and continues
   if seeding fails; if you can't log in as admin, check
   `docker compose logs app` for the seed line.
6. **Env is validated at boot.** JWT secrets under 32 chars or a malformed
   `MESSAGE_ENCRYPTION_KEY` make the app refuse to start — the error is in
   `docker compose logs app`.
