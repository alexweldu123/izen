#!/usr/bin/env bash
#
# deploy.sh — build & (re)deploy the izone-mono stack with docker-compose.
#
# First run does everything: checks prerequisites, generates a self-signed TLS
# cert, builds the images, and brings up postgres + app + nginx. The app
# container auto-runs migrations and seeds the admin on start.
#
# Re-runs are for updates: pull latest (with --pull), rebuild, roll the stack.
#
# Usage:
#   ./deploy.sh                 # build + up (uses current working tree)
#   ./deploy.sh --pull          # git pull first, then build + up
#   ./deploy.sh --logs          # after deploy, tail the app logs
#   SERVER_IP=1.2.3.4 ./deploy.sh   # override the cert IP (default below)
#
set -euo pipefail

# ── Config ───────────────────────────────────────────────────────────────────
SERVER_IP="${SERVER_IP:-15.204.112.146}"
SSL_DIR="deploy/ssl"
CERT="$SSL_DIR/izone.crt"
KEY="$SSL_DIR/izone.key"

# ── Args ─────────────────────────────────────────────────────────────────────
DO_PULL=false
DO_LOGS=false
for arg in "$@"; do
  case "$arg" in
    --pull) DO_PULL=true ;;
    --logs) DO_LOGS=true ;;
    -h|--help) grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

# Run from the repo root (directory this script lives in).
cd "$(dirname "$0")"

# Pick `docker compose` (v2) or `docker-compose` (v1).
if docker compose version >/dev/null 2>&1; then
  DC="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  DC="docker-compose"
else
  echo "✗ docker compose not found. Install Docker first." >&2
  exit 1
fi

log() { printf '\033[1;32m→ %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# ── Preflight ────────────────────────────────────────────────────────────────
[ -f .env ] || die ".env not found. Copy .env.example → .env and fill it in first."

# ── Self-signed TLS cert (generated once) ────────────────────────────────────
if [ ! -f "$CERT" ] || [ ! -f "$KEY" ]; then
  log "Generating self-signed TLS cert for $SERVER_IP ..."
  mkdir -p "$SSL_DIR"
  openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
    -keyout "$KEY" -out "$CERT" \
    -subj "/CN=$SERVER_IP" \
    -addext "subjectAltName=IP:$SERVER_IP"
else
  log "TLS cert already present — skipping."
fi

# ── Optional: pull latest code ───────────────────────────────────────────────
if $DO_PULL; then
  log "Pulling latest from git ..."
  git pull --ff-only
fi

# ── Build & roll the stack ───────────────────────────────────────────────────
log "Building images and starting the stack ..."
$DC up -d --build --remove-orphans

log "Waiting for the app to become healthy ..."
sleep 5
$DC ps

# ── Smoke test ───────────────────────────────────────────────────────────────
if curl -ksf "https://localhost/api/healthz" >/dev/null 2>&1; then
  log "Health check passed — https://$SERVER_IP is live."
else
  printf '\033[1;33m! Health check not passing yet. Check logs: %s logs -f app\033[0m\n' "$DC"
fi

if $DO_LOGS; then
  log "Tailing app logs (Ctrl-C to stop)..."
  $DC logs -f app
fi
