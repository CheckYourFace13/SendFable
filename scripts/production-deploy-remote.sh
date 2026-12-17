#!/usr/bin/env bash
# Server side of the production GitHub Actions deploy.
#
# The runner pipes this file to `bash -s` over SSH. It is not copied into the
# app image. Default target is the live checkout at /opt/sendfable.
#
# Rebuild command (the only compose mutation this script performs):
#   docker compose -p sendfable -f docker-compose.prod.yml up -d --build
# It never runs `docker compose down`, and it never prunes or deletes volumes.
set -euo pipefail

APP_DIR="${SENDFABLE_APP_DIR:-/opt/sendfable}"
LOCAL_ORIGIN="${SENDFABLE_LOCAL_ORIGIN:-http://127.0.0.1:3010}"
DEPLOY_LOCK="${SENDFABLE_DEPLOY_LOCK:-/var/lock/sendfable-deploy.lock}"
HEAVY_LOCK="${VPS_HEAVY_BUILD_LOCK:-/var/lock/vps-heavy-build.lock}"

MODE="${1:-}"
TARGET="${2:-}"
PREV="none"
RESOLVED="none"
MAIN_BEFORE=""
BUILT=0
ROOT_CODE=000
HEALTH_CODE=000
HEALTH_BODY=""
DEPLOY_LOCK_HELD=0
HEAVY_LOCK_HELD=0

usage() {
  echo "ERROR: usage: production-deploy-remote.sh <ff-main|detach|rollback> <40-char-sha>" >&2
}

emit() {
  # outcome deployed_sha
  printf 'SENDFABLE_DEPLOY_MARKER prev=%s deployed=%s outcome=%s\n' "$PREV" "$2" "$1"
}

# EXIT trap. Shellcheck cannot see that path.
# shellcheck disable=SC2317
cleanup() {
  if [ -n "${HEALTH_BODY}" ]; then
    rm -f "${HEALTH_BODY}"
  fi
  if [ "$DEPLOY_LOCK_HELD" -eq 1 ]; then
    rm -f "${DEPLOY_LOCK}.holder"
    flock -u 9 2>/dev/null || true
    DEPLOY_LOCK_HELD=0
  fi
  if [ "$HEAVY_LOCK_HELD" -eq 1 ]; then
    rm -f "${HEAVY_LOCK}.holder"
    flock -u 8 2>/dev/null || true
    HEAVY_LOCK_HELD=0
  fi
}
trap cleanup EXIT

compose_up() {
  docker compose -p sendfable -f docker-compose.prod.yml up -d --build
}

show_ps() {
  docker compose -p sendfable -f docker-compose.prod.yml ps || true
}

reclaim_build_disk() {
  # Same cleanup as scripts/docker-disk-cleanup.sh when this commit has it.
  # That script prunes builder cache, unused images, and stopped containers.
  # It does not prune volumes.
  local cleaner="${APP_DIR}/scripts/docker-disk-cleanup.sh"
  if [ -f "$cleaner" ]; then
    # shellcheck disable=SC1090
    source "$cleaner"
    sendfable_docker_cleanup
  fi
}

http_code() {
  local url=$1
  local out=""
  local status=0
  set +e
  out=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$url" 2>/dev/null)
  status=$?
  set -e
  if [ "$status" -ne 0 ] || [ -z "$out" ]; then
    printf '000'
    return 0
  fi
  printf '%s' "$out"
}

health_check_once() {
  local status=0
  ROOT_CODE=$(http_code "${LOCAL_ORIGIN}/")
  set +e
  HEALTH_CODE=$(curl -sS --max-time 10 -o "$HEALTH_BODY" -w '%{http_code}' "${LOCAL_ORIGIN}/api/health" 2>/dev/null)
  status=$?
  set -e
  if [ "$status" -ne 0 ] || [ -z "$HEALTH_CODE" ]; then
    HEALTH_CODE=000
  fi
  if [ "$ROOT_CODE" = "200" ] && [ "$HEALTH_CODE" = "200" ] && [ -f "$HEALTH_BODY" ] \
    && grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"' "$HEALTH_BODY"; then
    return 0
  fi
  return 1
}

wait_healthy() {
  # Production runs leave this unset (about two minutes). Tests may shorten it.
  local deadline=$((SECONDS + ${SENDFABLE_HEALTH_WAIT_SECONDS:-120}))
  local attempt=1
  while true; do
    if health_check_once; then
      echo "Local health checks passed on attempt ${attempt}."
      return 0
    fi
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "ERROR: ${LOCAL_ORIGIN}/ and ${LOCAL_ORIGIN}/api/health did not both succeed within 120s (last / -> ${ROOT_CODE}, /api/health -> ${HEALTH_CODE})."
      if [ -s "$HEALTH_BODY" ]; then
        echo "Health body (truncated):"
        head -c 400 "$HEALTH_BODY" || true
        echo
      fi
      return 1
    fi
    echo "Health not ready (attempt ${attempt}; / -> ${ROOT_CODE}, /api/health -> ${HEALTH_CODE})."
    attempt=$((attempt + 1))
    sleep 5
  done
}

refuse_unsafe_tree() {
  if [ -e src/lib/newsletter ] || [ -f scripts/assert-tdp-newsletter.sh ] \
    || [ -f scripts/require-tdp-newsletter-sources.sh ] || [ -f scripts/_tmp-sf-deploy-verify.sh ]; then
    echo "ERROR: Refusing to deploy because newsletter auto-send files are present."
    return 1
  fi
  if grep -R -n --exclude='*.test.ts' --exclude='*.test.tsx' enqueueAutopilotAutoSend src/lib src/worker >/dev/null 2>&1; then
    echo "ERROR: Refusing to deploy because enqueueAutopilotAutoSend is in the tree."
    return 1
  fi
  return 0
}

worker_image_guard() {
  # Matches scripts/deploy-production.sh. A missing file makes grep non-zero,
  # which is the success case for this guard.
  timeout 30 docker exec sendfable-worker sh -c \
    'test ! -d /app/src/lib/newsletter && ! grep -q enqueueAutopilotAutoSend /app/src/lib/autopilot/tick.ts /app/src/worker/index.ts'
}

capture_main() {
  MAIN_BEFORE=""
  if git show-ref --verify --quiet refs/heads/main; then
    MAIN_BEFORE=$(git rev-parse refs/heads/main)
  fi
}

# Put the worktree back on PREV. If this run fast-forwarded local main,
# point main at the commit it had before this run. This does not push.
restore_previous_git_state() {
  git checkout --detach "$PREV" || return 1
  if [ "$MODE" = "ff-main" ] && [ -n "$MAIN_BEFORE" ]; then
    git branch -f main "$MAIN_BEFORE" || return 1
  fi
}

fail_rollback() {
  local reason=$1
  echo "ERROR: ${reason}"
  local now=""
  now=$(git rev-parse HEAD 2>/dev/null || printf 'none')
  if [ "$now" != "$PREV" ] || { [ "$MODE" = "ff-main" ] && [ -n "$MAIN_BEFORE" ] && [ "$(git rev-parse refs/heads/main)" != "$MAIN_BEFORE" ]; }; then
    echo "Restoring previous commit ${PREV}."
    if ! restore_previous_git_state; then
      echo "ERROR: Could not check out ${PREV}. Production needs manual attention."
      emit rollback-unhealthy none
      exit 1
    fi
  fi
  if [ "$BUILT" -eq 0 ]; then
    echo "No rebuild had started. Running containers were left as they were."
    emit unchanged none
    exit 1
  fi
  echo "Rebuilding previous commit ${PREV}."
  if ! compose_up; then
    echo "ERROR: Rebuild of ${PREV} failed. Production needs manual attention."
    show_ps
    emit rollback-unhealthy "$PREV"
    exit 1
  fi
  show_ps
  if ! wait_healthy; then
    echo "ERROR: ${PREV} is not healthy after rollback. Production needs manual attention."
    emit rollback-unhealthy "$PREV"
    exit 1
  fi
  reclaim_build_disk || true
  echo "ERROR: Deploy failed. Rolled back to ${PREV}, and that build is healthy."
  emit rolled-back "$PREV"
  exit 1
}

acquire_locks() {
  local lock_dir
  lock_dir=$(dirname "$DEPLOY_LOCK")
  mkdir -p "$lock_dir" 2>/dev/null || true
  if ! touch "$DEPLOY_LOCK" 2>/dev/null; then
    DEPLOY_LOCK="${APP_DIR}/.sendfable-deploy.lock"
    touch "$DEPLOY_LOCK"
  fi
  exec 9>"$DEPLOY_LOCK"
  if ! flock -w 1500 9; then
    echo "ERROR: Another SendFable deploy holds the lock. Refusing to start."
    cat "${DEPLOY_LOCK}.holder" 2>/dev/null || true
    exit 4
  fi
  printf 'github-actions pid=%s started=%s\n' "$$" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${DEPLOY_LOCK}.holder"
  DEPLOY_LOCK_HELD=1

  if ! touch "$HEAVY_LOCK" 2>/dev/null; then
    echo "ERROR: Cannot create ${HEAVY_LOCK}. The deploy user must be able to lock it so this build does not overlap other builds on the VPS."
    exit 4
  fi
  exec 8>"$HEAVY_LOCK"
  if ! flock -w 1500 8; then
    echo "ERROR: The shared VPS heavy-build lock was held too long. Nothing was deployed."
    cat "${HEAVY_LOCK}.holder" 2>/dev/null || true
    exit 4
  fi
  printf 'github-actions project=sendfable pid=%s started=%s\n' "$$" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${HEAVY_LOCK}.holder"
  HEAVY_LOCK_HELD=1
}

require_clean_tree() {
  local dirty=""
  dirty=$(git status --porcelain --untracked-files=no)
  if [ -n "$dirty" ]; then
    echo "ERROR: ${APP_DIR} has tracked local changes. Not deploying."
    printf '%s\n' "$dirty"
    emit unchanged none
    exit 1
  fi
}

resolve_target() {
  local got=""
  if ! got=$(git rev-parse --verify "${TARGET}^{commit}"); then
    echo "ERROR: ${TARGET} is not a commit in this clone."
    emit unchanged none
    exit 1
  fi
  RESOLVED=$(printf '%s' "$got" | tr '[:upper:]' '[:lower:]')
  if [ "$RESOLVED" != "$TARGET" ]; then
    echo "ERROR: ${TARGET} did not resolve to itself."
    emit unchanged none
    exit 1
  fi
  if ! git merge-base --is-ancestor "$RESOLVED" origin/main; then
    echo "ERROR: ${RESOLVED} is not on origin/main. Refusing to deploy it."
    emit unchanged none
    exit 1
  fi
}

checkout_target() {
  if [ "$MODE" = "ff-main" ]; then
    if ! git checkout main; then
      echo "ERROR: Could not check out local branch main."
      emit unchanged none
      exit 1
    fi
    if ! git merge --ff-only "$RESOLVED"; then
      echo "ERROR: ${RESOLVED} is not a fast-forward of local main. Refusing to reset the branch."
      restore_previous_git_state || true
      emit unchanged none
      exit 1
    fi
  else
    if ! git checkout --detach "$RESOLVED"; then
      echo "ERROR: Could not check out ${RESOLVED}."
      restore_previous_git_state || true
      emit unchanged none
      exit 1
    fi
  fi
  local now=""
  now=$(git rev-parse HEAD)
  if [ "$now" != "$RESOLVED" ]; then
    echo "ERROR: HEAD ${now} is not target ${RESOLVED}."
    restore_previous_git_state || true
    emit unchanged none
    exit 1
  fi
}

if [ "$#" -ne 2 ]; then
  usage
  exit 2
fi

case "$MODE" in
  ff-main|detach|rollback) ;;
  *)
    usage
    exit 2
    ;;
esac

TARGET=$(printf '%s' "$TARGET" | tr '[:upper:]' '[:lower:]')
if ! printf '%s' "$TARGET" | grep -Eq '^[0-9a-f]{40}$'; then
  usage
  echo "ERROR: Target must be a full 40-character commit SHA." >&2
  exit 2
fi

if [ ! -d "$APP_DIR" ]; then
  echo "ERROR: ${APP_DIR} does not exist."
  emit unchanged none
  exit 1
fi
cd "$APP_DIR" || exit 1

for cmd in git docker curl flock timeout; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: ${cmd} is not installed."
    emit unchanged none
    exit 1
  fi
done
if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: docker compose plugin is not available."
  emit unchanged none
  exit 1
fi
if [ ! -e .git ]; then
  echo "ERROR: ${APP_DIR} is not a git checkout."
  emit unchanged none
  exit 1
fi
if [ ! -f docker-compose.prod.yml ]; then
  echo "ERROR: docker-compose.prod.yml is missing from ${APP_DIR}."
  emit unchanged none
  exit 1
fi
if [ "$(git rev-parse --is-shallow-repository)" = "true" ]; then
  echo "ERROR: ${APP_DIR} is a shallow clone. A full clone is required."
  emit unchanged none
  exit 1
fi

if ! git config --global --get-all safe.directory 2>/dev/null | grep -Fxq "$APP_DIR"; then
  git config --global --add safe.directory "$APP_DIR"
fi

export GIT_TERMINAL_PROMPT=0
# The manual deploy script uses this key when origin is SSH. HTTPS remotes ignore it.
# Only set it when this user can read the key, so a non-root deploy is not pointed at /root.
if [ -z "${GIT_SSH_COMMAND:-}" ] && [ -r /root/.ssh/github_deploy ]; then
  export GIT_SSH_COMMAND="ssh -i /root/.ssh/github_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
fi
HEALTH_BODY=$(mktemp)

acquire_locks
PREV=$(git rev-parse HEAD)
echo "Previous SHA: ${PREV}"
echo "Requested SHA: ${TARGET}"
echo "Mode: ${MODE}"

require_clean_tree
capture_main

if [ "$MODE" != "rollback" ] || ! git cat-file -e "${TARGET}^{commit}" 2>/dev/null; then
  # Update the remote-tracking ref explicitly. `git fetch origin main` alone
  # only writes FETCH_HEAD and would leave origin/main stale.
  if ! git fetch origin '+refs/heads/main:refs/remotes/origin/main'; then
    echo "ERROR: git fetch origin main failed."
    emit unchanged none
    exit 1
  fi
fi
if ! git rev-parse --verify origin/main >/dev/null 2>&1; then
  echo "ERROR: origin/main is missing after fetch."
  emit unchanged none
  exit 1
fi

resolve_target
echo "Resolved SHA: ${RESOLVED}"
checkout_target

if [ "$MODE" != "rollback" ]; then
  if ! refuse_unsafe_tree; then
    restore_previous_git_state || true
    emit unchanged none
    exit 1
  fi
fi

echo "Rebuilding ${RESOLVED}."
BUILT=1
if ! compose_up; then
  if [ "$MODE" = "rollback" ]; then
    echo "ERROR: Rebuild of rollback target ${RESOLVED} failed."
    show_ps
    emit rollback-unhealthy "$RESOLVED"
    exit 1
  fi
  fail_rollback "docker compose up -d --build failed for ${RESOLVED}."
fi
show_ps

if ! wait_healthy; then
  if [ "$MODE" = "rollback" ]; then
    echo "ERROR: Rollback target ${RESOLVED} failed health checks."
    emit rollback-unhealthy "$RESOLVED"
    exit 1
  fi
  fail_rollback "Health checks failed for ${RESOLVED}."
fi

if [ "$MODE" != "rollback" ]; then
  if ! worker_image_guard; then
    fail_rollback "Worker image failed the newsletter auto-send guard."
  fi
fi

reclaim_build_disk || true

if [ "$MODE" = "rollback" ]; then
  echo "Rollback rebuild of ${RESOLVED} is healthy."
  emit rolled-back "$RESOLVED"
  exit 0
fi

echo "Deploy of ${RESOLVED} is healthy."
emit success "$RESOLVED"
exit 0
