#!/usr/bin/env bash
# Builds the site and publishes dist/ to the directory public-caddy serves for soundcarvers.com.br.
#
# The served copy lives under public-caddy's existing /data volume
# (~/services/public-proxy/data/sites/soundcarvers-site -> /data/sites/soundcarvers-site in the container),
# so publishing never needs a container restart or a Caddy reload. The directory is root-owned like the rest
# of Caddy's data, hence sudo.
#
# Usage: scripts/deploy.sh            build, then sync
#        scripts/deploy.sh --no-build sync the existing dist/
set -euo pipefail

cd "$(dirname "$0")/.."
DEST="${SOUNDCARVERS_DEPLOY_DIR:-$HOME/services/public-proxy/data/sites/soundcarvers-site}"

if [[ "${1:-}" != "--no-build" ]]; then
  npm run build
fi
[[ -f dist/index.html ]] || { echo "dist/index.html missing; run npm run build" >&2; exit 1; }

sudo mkdir -p "$DEST"
# Open tabs can request fingerprinted photos long after the HTML changes.
sudo rsync -a --checksum --delete-after --delay-updates --filter='protect /_astro/***' \
  --chmod=D755,F644 --chown=root:root dist/ "$DEST/"

echo "Published $(find "$DEST" -type f | wc -l) files to $DEST"
