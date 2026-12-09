#!/usr/bin/env bash
# Pull-based GitOps auto-deployer for SoundCarvers (invoked by soundcarvers-deploy.timer).
# Watches origin/main in a clean deploy checkout separate from any dev working tree,
# detects which app(s) changed (site/, setlist/, or both), and runs scripts/deploy.sh.
#
# Usage:
#   scripts/auto-deploy.sh                   check origin/main and deploy if changed
#   scripts/auto-deploy.sh --force           deploy even if origin/main SHA already deployed
#   scripts/auto-deploy.sh --target <target> force target: all | site | setlist
set -euo pipefail

# Wrapped in main() so bash parses the entire script into memory before git reset updates it.
main() {
  local REPO_URL="${SOUNDCARVERS_REPO_URL:-https://github.com/viniciusbregoli/sound-carvers.git}"
  local BRANCH="${SOUNDCARVERS_DEPLOY_BRANCH:-main}"
  local STATE_DIR="${SOUNDCARVERS_STATE_DIR:-$HOME/services/soundcarvers}"
  local DEPLOY_REPO="${SOUNDCARVERS_DEPLOY_REPO:-$STATE_DIR/repo}"
  local LOCK_FILE="$STATE_DIR/deploy.lock"
  local DEPLOYED_SHA_FILE="$STATE_DIR/deployed-sha"
  local FAILED_SHA_FILE="$STATE_DIR/failed-sha"

  local FORCE=0
  local EXPLICIT_TARGET=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --force)
        FORCE=1
        shift
        ;;
      --target)
        [[ $# -ge 2 ]] || { echo "--target requires a value" >&2; exit 2; }
        EXPLICIT_TARGET="$2"
        shift 2
        ;;
      -h|--help)
        sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
        exit 0
        ;;
      *)
        echo "Unknown argument: $1" >&2
        exit 2
        ;;
    esac
  done

  mkdir -p "$STATE_DIR"

  exec 9>"$LOCK_FILE"
  if ! flock -n 9; then
    echo "Another soundcarvers deploy is already running; skipping."
    exit 0
  fi

  if [[ ! -d "$DEPLOY_REPO/.git" ]]; then
    echo "Bootstrapping deploy checkout at $DEPLOY_REPO..."
    git clone --branch "$BRANCH" --single-branch "$REPO_URL" "$DEPLOY_REPO"
  fi

  local REMOTE_SHA
  REMOTE_SHA="$(git -C "$DEPLOY_REPO" ls-remote --heads origin "$BRANCH" | awk '{print $1}')"
  if [[ -z "$REMOTE_SHA" ]]; then
    echo "Failed to resolve origin/$BRANCH" >&2
    exit 1
  fi

  local LAST_DEPLOYED_SHA LAST_FAILED_SHA
  LAST_DEPLOYED_SHA="$(cat "$DEPLOYED_SHA_FILE" 2>/dev/null || true)"
  LAST_FAILED_SHA="$(cat "$FAILED_SHA_FILE" 2>/dev/null || true)"

  if [[ "$FORCE" -eq 0 && -z "$EXPLICIT_TARGET" ]]; then
    if [[ "$REMOTE_SHA" == "$LAST_DEPLOYED_SHA" ]]; then
      exit 0
    fi
    if [[ "$REMOTE_SHA" == "$LAST_FAILED_SHA" ]]; then
      exit 0
    fi
  fi

  echo "Deploying origin/$BRANCH @ ${REMOTE_SHA:0:7} (previous: ${LAST_DEPLOYED_SHA:+${LAST_DEPLOYED_SHA:0:7}})"

  git -C "$DEPLOY_REPO" fetch --prune origin "$BRANCH"
  git -C "$DEPLOY_REPO" checkout -q "$BRANCH"
  git -C "$DEPLOY_REPO" reset --hard FETCH_HEAD
  # Keep site/node_modules cached between builds so deploys stay fast.
  git -C "$DEPLOY_REPO" clean -fd -e site/node_modules

  local TARGET="$EXPLICIT_TARGET"
  if [[ -z "$TARGET" ]]; then
    if [[ "$FORCE" -eq 1 || -z "$LAST_DEPLOYED_SHA" ]] || ! git -C "$DEPLOY_REPO" cat-file -e "${LAST_DEPLOYED_SHA}^{commit}" 2>/dev/null; then
      TARGET="all"
    else
      local CHANGED NEED_SITE=0 NEED_SETLIST=0
      CHANGED="$(git -C "$DEPLOY_REPO" diff --name-only "$LAST_DEPLOYED_SHA..$REMOTE_SHA")"
      if grep -q '^site/' <<< "$CHANGED"; then
        NEED_SITE=1
      fi
      if grep -q '^setlist/' <<< "$CHANGED"; then
        NEED_SETLIST=1
      fi

      if [[ "$NEED_SITE" -eq 1 && "$NEED_SETLIST" -eq 1 ]]; then
        TARGET="all"
      elif [[ "$NEED_SITE" -eq 1 ]]; then
        TARGET="site"
      elif [[ "$NEED_SETLIST" -eq 1 ]]; then
        TARGET="setlist"
      else
        TARGET="none"
      fi
    fi
  fi

  if [[ "$TARGET" == "none" ]]; then
    echo "No changes under site/ or setlist/ in ${REMOTE_SHA:0:7}; recording deployed SHA."
  else
    if ! "$DEPLOY_REPO/scripts/deploy.sh" "$TARGET"; then
      printf '%s\n' "$REMOTE_SHA" > "$FAILED_SHA_FILE"
      echo "Deploy failed for ${REMOTE_SHA:0:7} (target: $TARGET). Will retry automatically on next commit or with --force." >&2
      exit 1
    fi
  fi

  local tmp_sha
  tmp_sha="$(mktemp "$STATE_DIR/.deployed-sha.XXXXXX")"
  printf '%s\n' "$REMOTE_SHA" > "$tmp_sha"
  mv -f "$tmp_sha" "$DEPLOYED_SHA_FILE"
  rm -f "$FAILED_SHA_FILE"
  echo "Recorded deployed SHA: ${REMOTE_SHA:0:7}"
}

main "$@"
