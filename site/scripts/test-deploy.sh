#!/usr/bin/env bash
# Simulate a tab opening a lazy gallery image after a new release has replaced the page.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/scripts" "$tmp/site/scripts" "$tmp/site/dist/_astro" "$tmp/bin"
cp "$root/scripts/deploy.sh" "$tmp/scripts/"
cp "$root/site/scripts/deploy.sh" "$tmp/site/scripts/"

# Run the actual rsync as the test user, without asking for privileges.
cat > "$tmp/bin/sudo" <<'STUB'
#!/usr/bin/env bash
set -eu
case "$1" in
  mkdir|rsync) ;;
  *) exit 1 ;;
esac
args=()
for arg in "$@"; do
  if [[ "$arg" != --chown=root:root ]]; then args+=("$arg"); fi
done
exec "${args[@]}"
STUB
chmod +x "$tmp/bin/sudo"
export PATH="$tmp/bin:$PATH"

test_release() {
  local dest="$tmp/$1"
  shift
  mkdir -p "$dest/_astro"
  echo 'original photo' > "$dest/_astro/quarteto.old.avif"
  echo '<img loading="lazy" src="/_astro/quarteto.old.avif">' > "$dest/index.html"
  echo 'old page' > "$dest/removed.html"
  echo 'new photo' > "$tmp/site/dist/_astro/quarteto.new.avif"
  echo '<img loading="lazy" src="/_astro/quarteto.new.avif">' > "$tmp/site/dist/index.html"
  touch -r "$dest/index.html" "$tmp/site/dist/index.html"

  SOUNDCARVERS_SITE_DIR="$dest" SOUNDCARVERS_DEPLOY_DIR="$dest" \
    SOUNDCARVERS_SITE_HEALTH_URL="file://$dest/index.html" bash "$@" --no-build
  cmp "$tmp/site/dist/index.html" "$dest/index.html"
  cmp "$tmp/site/dist/_astro/quarteto.new.avif" "$dest/_astro/quarteto.new.avif"
  [[ ! -e "$dest/removed.html" ]]
  echo 'original photo' | cmp - "$dest/_astro/quarteto.old.avif"
}

test_release unified "$tmp/scripts/deploy.sh" site
test_release standalone "$tmp/site/scripts/deploy.sh"
