#!/usr/bin/env bash
# Builds and deploys the SoundCarvers public site (soundcarvers.com.br) and/or the
# setlist app (setlist.soundcarvers.com.br) on bregoli.
#
# Usage:
#   scripts/deploy.sh                 deploy both site and setlist
#   scripts/deploy.sh all             deploy both site and setlist
#   scripts/deploy.sh site            build and publish the Astro site to public-caddy
#   scripts/deploy.sh site --no-build publish existing site/dist/ without rebuilding
#   scripts/deploy.sh setlist         rebuild and restart the soundcarvers Docker container
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE_DEST="${SOUNDCARVERS_SITE_DIR:-$HOME/services/public-proxy/data/sites/soundcarvers-site}"
COMPOSE_FILE="${SOUNDCARVERS_COMPOSE_FILE:-$HOME/services/compose.yaml}"
SITE_HEALTH_URL="${SOUNDCARVERS_SITE_HEALTH_URL:-http://127.0.0.1:28102/}"
SETLIST_HEALTH_URL="${SOUNDCARVERS_SETLIST_HEALTH_URL:-http://127.0.0.1:8099/api/health}"

TARGET="all"
NO_BUILD=0

for arg in "$@"; do
  case "$arg" in
    all|site|setlist)
      TARGET="$arg"
      ;;
    --no-build)
      NO_BUILD=1
      ;;
    -h|--help)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

deploy_site() {
  echo "==> Deploying site (soundcarvers.com.br)..."
  local site_dir="$REPO_ROOT/site"
  cd "$site_dir"

  if [[ "$NO_BUILD" -eq 0 ]]; then
    local lock_sha stamp_file current_stamp
    lock_sha="$(sha256sum package-lock.json | awk '{print $1}')"
    stamp_file="node_modules/.deploy-lock.sha256"
    current_stamp="$(cat "$stamp_file" 2>/dev/null || true)"

    if [[ ! -d node_modules || "$lock_sha" != "$current_stamp" ]]; then
      echo "Installing site dependencies (npm ci)..."
      npm ci --no-audit --no-fund
      printf '%s\n' "$lock_sha" > "$stamp_file"
    fi

    npm run build
  fi

  [[ -f "$site_dir/dist/index.html" ]] || {
    echo "site/dist/index.html missing; run npm run build in site/" >&2
    exit 1
  }

  sudo mkdir -p "$SITE_DEST"
  # New hashed assets land before index.html changes (--delay-updates), and old files are removed only
  # after everything else is in place (--delete-after), so visitors mid-load never hit a missing asset.
  sudo rsync -a --delete-after --delay-updates --chmod=D755,F644 --chown=root:root "$site_dir/dist/" "$SITE_DEST/"

  echo "Published $(find "$SITE_DEST" -type f | wc -l) files to $SITE_DEST"

  if ! curl -sfI "$SITE_HEALTH_URL" >/dev/null; then
    echo "Site health check failed: $SITE_HEALTH_URL" >&2
    exit 1
  fi
  echo "Site health check OK ($SITE_HEALTH_URL)"
}

deploy_setlist() {
  echo "==> Deploying setlist (setlist.soundcarvers.com.br)..."
  [[ -f "$COMPOSE_FILE" ]] || {
    echo "Compose file not found: $COMPOSE_FILE" >&2
    exit 1
  }

  # Point the compose service's build context at this checkout's setlist/ directory.
  # The Dockerfile runs npm ci, npm run build, and npm test inside the build stage.
  SOUNDCARVERS_SETLIST_BUILD_CONTEXT="$REPO_ROOT/setlist" \
    docker compose -f "$COMPOSE_FILE" up -d --build soundcarvers

  echo "Waiting for setlist health check ($SETLIST_HEALTH_URL)..."
  for _ in $(seq 1 30); do
    if curl -sf "$SETLIST_HEALTH_URL" >/dev/null; then
      echo "Setlist health check OK ($SETLIST_HEALTH_URL)"
      return 0
    fi
    sleep 1
  done

  echo "Setlist health check failed after 30s: $SETLIST_HEALTH_URL" >&2
  docker logs --tail 40 soundcarvers >&2 || true
  exit 1
}

case "$TARGET" in
  all)
    deploy_site
    deploy_setlist
    ;;
  site)
    deploy_site
    ;;
  setlist)
    deploy_setlist
    ;;
esac

echo "==> Deploy complete ($TARGET)"
