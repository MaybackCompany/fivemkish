#!/usr/bin/env bash
#
# Production deploy for the self-hosted PM2 + Next.js application.
#
# The live build is selected by the ignored `.deploy/live-build` pointer. The
# tracked PM2 configuration reads that pointer, so a release never edits source
# files. A candidate is promoted only after schema sync, a complete build,
# restart, and application + database health checks. Each candidate contains
# its own public/ snapshot, so restoring the pointer also restores static and
# AI-discovery bytes instead of serving them from the mutable checkout.
#
# Usage:
#   bash scripts/deploy.sh
#   bash scripts/deploy.sh .next-build478
set -euo pipefail

cd "$(dirname "$0")/.."

STATE_DIR=".deploy"
LIVE_POINTER="${STATE_DIR}/live-build"
PREVIOUS_POINTER="${STATE_DIR}/previous-build"
LOCK="${STATE_DIR}/lock"

is_build_name() {
  [[ "${1:-}" =~ ^\.next-build[0-9]+$ ]]
}

is_complete_build() {
  local build="${1:-}"
  is_build_name "${build}" \
    && node scripts/lib/build-contract.js "${build}" >/dev/null 2>&1
}

snapshot_release_files() {
  local build="$1"
  local release_root="${build}/release"
  local file
  local operational_files=(
    "scripts/cron-runner.mjs"
    "scripts/check-seo-urls.mjs"
    "scripts/lib/runtime-build.mjs"
    "scripts/lib/build-contract.js"
    "src/lib/legacy-redirects.ts"
  )

  mkdir -p "${release_root}"
  cp -R public "${release_root}/public"
  for file in "${operational_files[@]}"; do
    mkdir -p "${release_root}/$(dirname "${file}")"
    cp "${file}" "${release_root}/${file}"
  done
}

read_pointer() {
  local file="$1"
  if [ ! -f "${file}" ]; then
    return 1
  fi

  local value
  value=$(tr -d '\r\n' < "${file}")
  if ! is_build_name "${value}"; then
    echo "[deploy] ABORT: ${file} contains an invalid build name." >&2
    return 2
  fi
  printf '%s' "${value}"
}

list_build_names_desc() {
  local path
  local build
  local number
  local numbered=()

  while IFS= read -r path; do
    build="${path#./}"
    if is_build_name "${build}"; then
      number="${build#.next-build}"
      numbered+=("${number} ${build}")
    fi
  done < <(find . -maxdepth 1 -type d -name '.next-build*' -print 2>/dev/null)

  if [ "${#numbered[@]}" -gt 0 ]; then
    printf '%s\n' "${numbered[@]}" | sort -nr | sed -E 's/^[0-9]+ //'
  fi
}

latest_complete_build() {
  local candidate
  while IFS= read -r candidate; do
    if is_complete_build "${candidate}"; then
      printf '%s' "${candidate}"
      return 0
    fi
  done < <(list_build_names_desc)
  return 1
}

write_pointer() {
  local file="$1"
  local value="$2"
  local temp="${file}.tmp.$$"

  if ! is_build_name "${value}"; then
    echo "[deploy] ABORT: refusing to write invalid build pointer '${value}'." >&2
    return 1
  fi
  printf '%s\n' "${value}" > "${temp}"
  mv -f "${temp}" "${file}"
}

wait_for_health() {
  local attempts="${DEPLOY_HEALTH_ATTEMPTS:-20}"
  local delay_seconds="${DEPLOY_HEALTH_DELAY_SECONDS:-3}"
  local root_url="${DEPLOY_ROOT_HEALTH_URL:-http://127.0.0.1:${PORT}/}"
  local database_url="${DEPLOY_DATABASE_HEALTH_URL:-http://127.0.0.1:${PORT}/api/health/ready}"
  local attempt

  if ! [[ "${attempts}" =~ ^[1-9][0-9]*$ ]] || ! [[ "${delay_seconds}" =~ ^[0-9]+$ ]]; then
    echo "[deploy] ABORT: health attempts/delay must be non-negative integers." >&2
    return 1
  fi

  for ((attempt = 1; attempt <= attempts; attempt++)); do
    if curl --connect-timeout 3 --max-time 10 -fsS -o /dev/null "${root_url}" \
      && curl --connect-timeout 3 --max-time 15 -fsS -o /dev/null "${database_url}"; then
      echo "[deploy] health OK: app and database-backed API answered successfully."
      return 0
    fi
    echo "[deploy] health pending (${attempt}/${attempts})..."
    if [ "${attempt}" -lt "${attempts}" ]; then
      sleep "${delay_seconds}"
    fi
  done

  echo "[deploy] health FAILED after ${attempts} attempts." >&2
  return 1
}

rollback() {
  local reason="$1"
  echo "[deploy] RELEASE FAILED: ${reason}" >&2
  echo "[deploy] restoring previous build ${CURRENT}..." >&2

  if ! is_complete_build "${CURRENT}"; then
    echo "[deploy] CRITICAL: previous build ${CURRENT} is no longer complete; automatic rollback is impossible." >&2
    exit 1
  fi

  write_pointer "${LIVE_POINTER}" "${CURRENT}"
  if ! pm2 restart ecosystem.config.js --update-env; then
    echo "[deploy] CRITICAL: PM2 could not restart the restored build ${CURRENT}." >&2
    exit 1
  fi
  if ! wait_for_health; then
    echo "[deploy] CRITICAL: restored build ${CURRENT} did not pass health checks." >&2
    exit 1
  fi

  echo "[deploy] rollback complete; ${CURRENT} is serving again." >&2
  exit 1
}

# A reproducible release must compile exactly the named commit.
DIRTY=$(git status --porcelain 2>/dev/null || true)
if [ -n "${DIRTY}" ]; then
  echo "[deploy] ABORT: working tree is dirty. Commit or stash before deploying."
  echo "${DIRTY}" | sed 's/^/[deploy]   /'
  exit 1
fi

mkdir -p "${STATE_DIR}"
if ! mkdir "${LOCK}" 2>/dev/null; then
  echo "[deploy] ABORT: another deploy is running (${LOCK} exists)."
  echo "[deploy] Inspect the active process before removing a stale lock."
  exit 1
fi
trap 'rmdir "${LOCK}" 2>/dev/null || true' EXIT

# Resolve the currently selected build before creating the candidate. A missing
# runtime pointer is supported for migration from the legacy tracked pointer:
# the newest complete rotated build becomes the initial known-good build.
POINTER_STATUS=0
CURRENT=$(read_pointer "${LIVE_POINTER}") || POINTER_STATUS=$?
if [ "${POINTER_STATUS}" -eq 2 ]; then
  exit 1
fi
if [ -z "${CURRENT:-}" ]; then
  CURRENT=$(latest_complete_build || true)
fi
if [ -z "${CURRENT:-}" ] || ! is_complete_build "${CURRENT}"; then
  echo "[deploy] ABORT: no complete previous build is available for rollback."
  echo "[deploy] Bootstrap the first production build manually, verify it, then write its name to ${LIVE_POINTER}."
  exit 1
fi

if [ -n "${1:-}" ]; then
  TARGET="$1"
else
  LATEST_NAME=$(list_build_names_desc | head -1 || true)
  LATEST_NUMBER="${LATEST_NAME#.next-build}"
  TARGET=".next-build$(( 10#${LATEST_NUMBER:-0} + 1 ))"
fi

if ! is_build_name "${TARGET}"; then
  echo "[deploy] ABORT: target must match .next-build<N>; received '${TARGET}'."
  exit 1
fi
if [ -e "${TARGET}" ]; then
  echo "[deploy] ABORT: ${TARGET} already exists. Use a fresh build number."
  exit 1
fi

PORT=$(grep -oE 'start -p [0-9]+' ecosystem.config.js | grep -oE '[0-9]+' | head -1 || true)
PORT="${PORT:-3001}"
echo "[deploy] previous: ${CURRENT}  candidate: ${TARGET}  port: ${PORT}"

# Prisma must read the production database, and schema synchronization is a
# release gate. `CI=1` prevents an interactive data-loss prompt from hanging a
# non-interactive deployment; no --accept-data-loss is ever supplied.
if [ ! -f .env.production ]; then
  echo "[deploy] ABORT: .env.production is missing."
  exit 1
fi
DB_URL=$(grep -aE '^DATABASE_URL=' .env.production 2>/dev/null | head -1 \
  | sed -E 's/^DATABASE_URL=//' \
  | tr -d '\r' | tr -d '\357\273\277' \
  | sed -E "s/^[[:space:]]*['\"]?//; s/['\"]?[[:space:]]*$//")
if [ -z "${DB_URL}" ]; then
  echo "[deploy] ABORT: DATABASE_URL is missing from .env.production."
  exit 1
fi

echo "[deploy] synchronizing Prisma schema (data-loss operations disabled)..."
if ! DATABASE_URL="${DB_URL}" CI=1 pnpm exec prisma db push; then
  echo "[deploy] ABORT: Prisma schema synchronization failed. Previous build ${CURRENT} remains live." >&2
  exit 1
fi
echo "[deploy] schema sync OK."

echo "[deploy] building ${TARGET}..."
NEXT_DIST_DIR="${TARGET}/release/.next" pnpm run build

if ! snapshot_release_files "${TARGET}"; then
  echo "[deploy] ABORT: could not snapshot post-build public and operational files into ${TARGET}." >&2
  echo "[deploy] Previous build ${CURRENT} remains selected." >&2
  exit 1
fi

if ! is_complete_build "${TARGET}"; then
  echo "[deploy] ABORT: ${TARGET} is incomplete (runtime config, build manifests, public, or scheduler snapshot missing/invalid)."
  echo "[deploy] Previous build ${CURRENT} remains selected."
  exit 1
fi

{
  echo "commit=$(git rev-parse HEAD)"
  echo "branch=$(git rev-parse --abbrev-ref HEAD)"
  echo "built_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "target=${TARGET}"
} > "${TARGET}/PROVENANCE"
echo "[deploy] provenance: $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD)"

# Promote through an atomic runtime pointer. Tracked ecosystem.config.js is
# never edited. PM2 re-evaluates it and reads the new pointer on restart.
write_pointer "${LIVE_POINTER}" "${TARGET}"
echo "[deploy] promoted runtime pointer to ${TARGET}; restarting PM2..."
if ! pm2 restart ecosystem.config.js --update-env; then
  rollback "PM2 restart failed for ${TARGET}"
fi
if ! wait_for_health; then
  rollback "${TARGET} did not pass post-restart health checks"
fi

# The canonical URL smoke begins by proving that the restarted origin serves
# this exact candidate's public manifests; only then does it check sitemap,
# discovery, redirects, 410s, and rendered canonical behavior.
if ! QA_DIST_DIR="${TARGET}" pnpm seo:urls "http://127.0.0.1:${PORT}"; then
  rollback "${TARGET} did not pass runtime identity and search-surface checks"
fi

write_pointer "${PREVIOUS_POINTER}" "${CURRENT}"

# Search notification is best-effort and happens only after runtime identity,
# health, and canonical search surfaces have all passed. Failure does not make
# a healthy deployment unavailable.
echo "[deploy] submitting changed URLs to IndexNow..."
pnpm indexnow:changed || echo "[deploy] WARN: IndexNow submission failed (non-fatal)."

echo "[deploy] done. live=${TARGET}; rollback=${CURRENT}; provenance=$(git rev-parse --short HEAD)"
