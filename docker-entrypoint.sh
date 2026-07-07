#!/bin/sh
# Container entrypoint: apply DB migrations, seed the admin (if configured),
# then start the SSR + API server. Runs from the api workspace so relative
# paths (./drizzle, ./uploads) resolve correctly.
set -e

cd /app/apps/api

echo "→ Applying database migrations..."
node dist/db/migrate.js

if [ -n "$SEED_ADMIN_EMAIL" ]; then
  echo "→ Seeding super-admin ($SEED_ADMIN_EMAIL)..."
  node dist/db/seed.js || echo "  (seed skipped/failed — continuing)"
fi

echo "→ Starting server on port ${PORT:-3000}..."
exec node dist/server.js
