# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────────────────────────
# Stage 1: build — installs all deps and builds shared → web → api (in order).
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS build
WORKDIR /app

# .npmrc carries `legacy-peer-deps=true`, required for the React 19 install.
COPY .npmrc package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

# Copy the rest of the source (node_modules/dist are excluded via .dockerignore).
COPY . .

# VITE_* vars are baked into the client bundle at build time.
ARG VITE_PUBLIC_API_URL=/api
ARG VITE_GOOGLE_MAPS_API_KEY=AIzaSyB4pLcVWRti2xVXT6ET39yxUc-7j3ggKtY
ENV VITE_PUBLIC_API_URL=$VITE_PUBLIC_API_URL
ENV VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY

# Root build script enforces order: shared → web → api.
RUN npm run build

# ─────────────────────────────────────────────────────────────────────────────
# Stage 2: runtime — carries the built tree and runs the API (SSR + /api).
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Copy the fully built workspace (dist + node_modules + drizzle migrations).
COPY --from=build /app ./

COPY docker-entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
