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
# New hashed assets land before index.html changes (--delay-updates), and old files are removed only
# after everything else is in place (--delete-after), so visitors mid-load never hit a missing asset.
sudo rsync -a --delete-after --delay-updates --chmod=D755,F644 --chown=root:root dist/ "$DEST/"

echo "Published $(find "$DEST" -type f | wc -l) files to $DEST"
