#!/usr/bin/env bash
set -euo pipefail

# Yellow Ribbon Travels (yrt) — One-Time VPS Setup & Idempotent Update Script
# Usage:
#   ./update.sh                  # Normal update (runs one-time setup automatically on first run)
#   ./update.sh --force-setup    # Re-run one-time setup checks (Redis 13535, systemd, .env, sync-live)
#   ./update.sh --skip-git       # Skip git stash / git pull
#   ./update.sh --skip-redis-install  # Skip apt-get install of redis-server if missing

APP_NAME="yrt"
APP_PORT="${PORT:-3679}"
REDIS_PORT="${REDIS_PORT:-13535}"
STATE_FILE=".data/.yrt_setup_v2_completed"

FORCE_SETUP="false"
SKIP_GIT="false"
SKIP_REDIS_INSTALL="false"

while [ $# -gt 0 ]; do
  case "$1" in
    --force-setup)
      FORCE_SETUP="true"
      shift
      ;;
    --skip-git)
      SKIP_GIT="true"
      shift
      ;;
    --skip-redis-install)
      SKIP_REDIS_INSTALL="true"
      shift
      ;;
    -h|--help)
      cat <<'EOF'
Yellow Ribbon Travels — Setup & Update Runner

Usage:
  ./update.sh [options]

Options:
  --force-setup         Re-run one-time VPS provisioning checks & live catalog sync
  --skip-git            Do not run git pull before building
  --skip-redis-install  Skip apt-get installation if redis-server is not yet installed
  -h, --help            Show this help output
EOF
      exit 0
      ;;
    *)
      echo "[ERROR] Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

log() {
  printf "\n[%s] %s\n" "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$1"
}

warn() {
  printf "[WARN] %s\n" "$1" >&2
}

run_priv() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    warn "Root or sudo is required to run: $*"
    return 1
  fi
}

# ---------------------------------------------------------------------------
# Phase 1: Preflight & SQLite Database Backup
# ---------------------------------------------------------------------------
log "Phase 1/7: Preflight checks & SQLite database backup"

for cmd in node npm git; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Required command not found on PATH: $cmd" >&2
    exit 1
  fi
done

NODE_MAJOR="$(node -p "parseInt(process.versions.node.split('.')[0], 10)")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "[ERROR] Node.js >= 20 is required (found $(node -v))." >&2
  exit 1
fi
echo "Node: $(node -v) | npm: $(npm -v) | App port: ${APP_PORT} | Redis port: ${REDIS_PORT}"

mkdir -p .data .data/backups public/uploads

if [ -f ".data/travels.db" ]; then
  BACKUP_FILE=".data/backups/travels-$(date +%Y%m%d-%H%M%S).db"
  cp ".data/travels.db" "$BACKUP_FILE"
  echo "Backed up .data/travels.db -> $BACKUP_FILE"
  # Keep the 5 most recent backups
  # shellcheck disable=SC2012
  ls -1t .data/backups/travels-*.db 2>/dev/null | tail -n +6 | xargs -r rm -f || true
else
  echo "No existing .data/travels.db found yet (will be initialized by db:push)."
fi

# ---------------------------------------------------------------------------
# Phase 2: Git Pull (unless --skip-git)
# ---------------------------------------------------------------------------
if [ "$SKIP_GIT" = "false" ]; then
  log "Phase 2/7: Syncing repository changes"
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    if [ -n "$(git status --porcelain)" ]; then
      STASH_MSG="yrt-auto-update-$(date +%Y%m%d-%H%M%S)"
      git stash push -u -m "$STASH_MSG"
      warn "Working tree had uncommitted changes; stashed as '$STASH_MSG'."
    fi
    if git rev-parse --abbrev-ref --symbolic-full-name "@{u}" >/dev/null 2>&1; then
      git pull --ff-only
    else
      warn "No git upstream tracking branch configured; skipping git pull."
    fi
  else
    warn "Not inside a Git repository; skipping git pull."
  fi
else
  log "Phase 2/7: Skipping git pull (--skip-git)"
fi

# ---------------------------------------------------------------------------
# Phase 3: Dependencies & Schema Migration
# ---------------------------------------------------------------------------
log "Phase 3/7: Installing dependencies & applying database schema"
npm install --legacy-peer-deps
npm run db:push

# ---------------------------------------------------------------------------
# Phase 4: Guarded One-Time Setup (! -f "$STATE_FILE" or --force-setup)
# ---------------------------------------------------------------------------
if [ ! -f "$STATE_FILE" ] || [ "$FORCE_SETUP" = "true" ]; then
  log "Phase 4/7: Running one-time VPS setup (Redis 100 MB on :${REDIS_PORT}, .env, PM2, live sync)"

  # 1. Install Redis if missing
  if ! command -v redis-server >/dev/null 2>&1; then
    if [ "$SKIP_REDIS_INSTALL" = "false" ] && command -v apt-get >/dev/null 2>&1; then
      echo "Installing redis-server via apt-get..."
      run_priv apt-get update -y && run_priv apt-get install -y redis-server
    else
      warn "redis-server not installed (or skipped). App will use bounded in-memory LRU fallback."
    fi
  fi

  # 2. Configure dedicated Redis 100 MB LRU service on port 13535
  if command -v redis-server >/dev/null 2>&1 && [ -f "deploy/redis.conf" ]; then
    if command -v systemctl >/dev/null 2>&1 && run_priv true 2>/dev/null; then
      echo "Installing /etc/redis/redis-yrt.conf and systemd unit redis-yrt.service..."
      run_priv mkdir -p /etc/redis
      run_priv cp "deploy/redis.conf" /etc/redis/redis-yrt.conf

      REDIS_BIN="$(command -v redis-server)"
      TMP_UNIT="$(mktemp)"
      cat >"$TMP_UNIT" <<EOF
[Unit]
Description=Yellow Ribbon Travels 100MB LRU Cache (Redis :${REDIS_PORT})
After=network.target

[Service]
Type=simple
ExecStart=${REDIS_BIN} /etc/redis/redis-yrt.conf --supervised systemd
Restart=always
RestartSec=3
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF
      run_priv mv "$TMP_UNIT" /etc/systemd/system/redis-yrt.service
      run_priv chmod 644 /etc/systemd/system/redis-yrt.service
      run_priv systemctl daemon-reload
      run_priv systemctl enable --now redis-yrt || warn "Could not start redis-yrt via systemd; falling back."
    else
      echo "Systemd/sudo unavailable; launching redis-server deploy/redis.conf directly..."
      redis-server deploy/redis.conf --daemonize yes || warn "Could not daemonize redis-server."
    fi
  fi

  # 3. Ensure .env contains REDIS_URL=redis://127.0.0.1:13535
  if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
      cp ".env.example" ".env"
      echo "Created .env from .env.example."
    else
      touch ".env"
      echo "Created empty .env file."
    fi
  fi

  if grep -q "^REDIS_URL=" ".env"; then
    echo "REDIS_URL already present in .env (leaving existing value untouched)."
  else
    printf "\nREDIS_URL=redis://127.0.0.1:%s\n" "$REDIS_PORT" >> ".env"
    echo "Appended REDIS_URL=redis://127.0.0.1:${REDIS_PORT} to .env."
  fi

  # 4. Ensure PM2 is installed
  if ! command -v pm2 >/dev/null 2>&1; then
    echo "PM2 not found; attempting global install (npm install -g pm2)..."
    npm install -g pm2 || warn "Could not globally install pm2 (insufficient permissions). Install pm2 manually or run via systemd/Docker."
  fi

  # 5. One-time database reset (preserving 'users' & 'site_settings') + live catalog rewrite
  echo "Running one-time clean database rewrite (preserving users/admins & site_settings)..."
  if [ "$FORCE_SETUP" = "true" ]; then
    npx tsx src/infrastructure/db/sync-live-site.ts --reset-preserve-admins --force
  else
    npx tsx src/infrastructure/db/sync-live-site.ts --reset-preserve-admins
  fi

  # 6. Write completion marker
  cat >"$STATE_FILE" <<EOF
completed_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
node_version=$(node -v)
redis_port=${REDIS_PORT}
app_name=${APP_NAME}
EOF
  echo "One-time setup recorded at $STATE_FILE"
else
  log "Phase 4/7: One-time setup already completed ($STATE_FILE found). Checking incremental live sync markers..."
  npm run db:sync-live
fi

# ---------------------------------------------------------------------------
# Phase 5: Ongoing Runtime & Media Integrity Checks (Every Run)
# ---------------------------------------------------------------------------
log "Phase 5/7: Verifying Redis cache (: ${REDIS_PORT}) & HLS media assets"

if command -v redis-cli >/dev/null 2>&1; then
  if ! redis-cli -p "$REDIS_PORT" ping >/dev/null 2>&1; then
    warn "Redis not responding on port ${REDIS_PORT}; attempting start..."
    if command -v systemctl >/dev/null 2>&1 && run_priv true 2>/dev/null; then
      run_priv systemctl restart redis-yrt || true
    elif command -v redis-server >/dev/null 2>&1 && [ -f "deploy/redis.conf" ]; then
      redis-server deploy/redis.conf --daemonize yes || true
    fi
  fi

  if redis-cli -p "$REDIS_PORT" ping >/dev/null 2>&1; then
    REDIS_MAXMEM="$(redis-cli -p "$REDIS_PORT" CONFIG GET maxmemory | tail -n 1 | tr -d '\r')"
    REDIS_POLICY="$(redis-cli -p "$REDIS_PORT" CONFIG GET maxmemory-policy | tail -n 1 | tr -d '\r')"
    echo "Redis PONG on :${REDIS_PORT} | maxmemory=${REDIS_MAXMEM} bytes | policy=${REDIS_POLICY}"
  else
    warn "Redis unreachable on :${REDIS_PORT}; Next.js will continue with in-memory LRU fallback."
  fi
else
  warn "redis-cli not installed; skipping Redis runtime check."
fi

for media_file in \
  "public/videos/hero/master.m3u8" \
  "public/videos/hero/720p/index.m3u8" \
  "public/videos/hero/poster.webp"; do
  if [ ! -s "$media_file" ]; then
    echo "[ERROR] Required HLS hero asset missing or empty: $media_file" >&2
    exit 1
  fi
done
echo "Verified HLS hero manifest, playlist, and poster.webp."

# ---------------------------------------------------------------------------
# Phase 6: Smoke Tests & Production Build
# ---------------------------------------------------------------------------
log "Phase 6/7: Running smoke tests & Next.js production build"
npm test
npm run build

# ---------------------------------------------------------------------------
# Phase 7: Cache Flush, PM2 Reload/Start & Health Verification
# ---------------------------------------------------------------------------
log "Phase 7/7: Reloading application & verifying /api/health"

if command -v redis-cli >/dev/null 2>&1 && redis-cli -p "$REDIS_PORT" ping >/dev/null 2>&1; then
  redis-cli -p "$REDIS_PORT" FLUSHDB >/dev/null && echo "Flushed volatile Redis cache DB on :${REDIS_PORT}."
fi

if command -v pm2 >/dev/null 2>&1; then
  if [ -f "deploy/ecosystem.config.cjs" ]; then
    pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
    pm2 start deploy/ecosystem.config.cjs --update-env
  else
    pm2 reload "$APP_NAME" --update-env || pm2 start npm --name "$APP_NAME" -- run start -- -p "$APP_PORT" -H 0.0.0.0
  fi
  pm2 save || true
else
  warn "pm2 not installed; start the app manually with: PORT=${APP_PORT} npm run start"
fi

if command -v curl >/dev/null 2>&1; then
  READY="false"
  for _ in $(seq 1 30); do
    if curl -sf "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1; then
      READY="true"
      break
    fi
    sleep 1
  done

  if [ "$READY" = "true" ]; then
    echo "Health payload:"
    curl -s "http://127.0.0.1:${APP_PORT}/api/health"
    printf "\n"
    for route in "/" "/tours" "/destinations" "/videos/hero/master.m3u8"; do
      CODE="$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:${APP_PORT}${route}")"
      echo "GET ${route} -> HTTP ${CODE}"
    done
  else
    warn "Server did not respond on http://127.0.0.1:${APP_PORT}/api/health within 30s (expected if PM2 was skipped)."
  fi
else
  warn "curl not found; skipping HTTP health verification."
fi

log "Done! Yellow Ribbon Travels update completed cleanly."
