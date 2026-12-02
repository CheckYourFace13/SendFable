#!/usr/bin/env bash
# Run a high-memory build/deploy under the shared VPS lock.
# Usage: vps-with-heavy-build-lock.sh <project-name> -- <command...>
set -euo pipefail
PROJECT="${1:-unknown}"
shift || true
if [ "${1:-}" = "--" ]; then shift; fi
if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <project-name> -- <command...>" >&2
  exit 2
fi
LOCK="${VPS_HEAVY_BUILD_LOCK:-/var/lock/vps-heavy-build.lock}"
touch "$LOCK"
exec 8>"$LOCK"
if ! flock -n 8; then
  echo "VPS_HEAVY_BUILD_LOCK_HELD: waiting not supported in non-interactive mode; retry later (holder=$(cat "${LOCK}.holder" 2>/dev/null || true))"
  exit 4
fi
echo "pid=$$ host=$(hostname) project=$PROJECT started=$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${LOCK}.holder"
trap 'rm -f "${LOCK}.holder"; flock -u 8' EXIT
exec "$@"
