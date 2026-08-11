#!/usr/bin/env bash
#
# Production deploy for the pm2-served Next.js app (Windows + pm2 `next start`).
#
# CANONICAL FLOW = build-swap (see docs/adr/0001-build-swap-deploy.md):
#   1. Build into a FRESH `.next-build<N>` dir (NEXT_DIST_DIR honored at build).
#   2. Verify the build emitted prerender-manifest.json (a flaky static export
#      once crash-looped with only a BUILD_ID present).
#   3. Flip ecosystem.config.js NEXT_DIST_DIR -> the fresh dir.
#   4. pm2 restart ecosystem.config.js (serve phase reads the new env).
# The live dir keeps serving until step 4, so a failed build never takes the
# site down. Rollback = point NEXT_DIST_DIR back, `pm2 restart ecosystem.config.js`.
#
# Why NOT build `.next` in place: Windows keeps the in-use build dir locked while
# pm2 serves it, so it can't be overwritten/renamed. Fresh dir + pointer flip is
# the only swap that works here. (The old in-place flow built `.next` while the
# ecosystem pinned `.next-build173` -> it served the STALE dir = a no-op deploy.)
#
# Usage:
#   bash scripts/deploy.sh            # auto-pick next build number
#   bash scripts/deploy.sh .next-build174   # explicit target dir
set -euo pipefail
cd "$(dirname "$0")/.."

# Refuse a dirty tree. A build from uncommitted work is a build nobody can
# reproduce, and the commit stamped into PROVENANCE below would name source that
# is not what was compiled — worse than no stamp, because it reads as authority.
#
# 2026-08-08: build461 failed on 27 "use client" errors, the fix was made in the
# working tree to get build462 out, and production then ran for forty minutes on
# code that existed nowhere but this disk. Losing the box would have lost the
# only copy of what was serving.
#
# No escape flag, deliberately. The only reason one ever looks necessary is the
# hurry that produced the incident above. Commit or stash; both take seconds.
DIRTY=$(git status --porcelain 2>/dev/null || true)
if [ -n "${DIRTY}" ]; then
  echo "[deploy] ABORT: working tree is dirty. Commit or stash before deploying."
  echo "${DIRTY}" | sed 's/^/[deploy]   /'
  exit 1
fi

LOCK=".deploy.lock"
# mkdir is atomic — only one deploy can hold the lock at a time (two concurrent
# builds writing the same dir is what caused the 502).
if ! mkdir "${LOCK}" 2>/dev/null; then
  echo "[deploy] ABORT: a build/deploy is already running (${LOCK} exists)."
  echo "[deploy] Wait for it to finish, or remove ${LOCK} if it is stale."
  exit 1
fi
trap 'rmdir "${LOCK}" 2>/dev/null || true' EXIT

# Resolve target dir: explicit arg, else newest .next-build<N> + 1.
if [ "${1:-}" != "" ]; then
  TARGET="$1"
else
  LATEST=$(ls -d .next-build*/ 2>/dev/null | sed 's#.*\.next-build##; s#/##' | grep -E '^[0-9]+$' | sort -n | tail -1)
  NEXT=$(( ${LATEST:-0} + 1 ))
  TARGET=".next-build${NEXT}"
fi

if [ -e "${TARGET}" ]; then
  echo "[deploy] ABORT: ${TARGET} already exists. Pass a fresh, unused dir name (e.g. a higher .next-build<N>)."
  exit 1
fi

CURRENT=$(grep -oE '\.next-build[0-9]+' ecosystem.config.js | head -1 || true)
echo "[deploy] current live dir: ${CURRENT:-<none>}  ->  building: ${TARGET}"

# Apply additive schema changes BEFORE building. The generated Prisma client
# selects every scalar column, so a new build's course/lesson queries 500 unless
# the columns exist. NO --accept-data-loss: db push aborts (set -e) rather than
# drop anything, so a drifted DB can never lose data here.
# Strip a UTF-8 BOM, CR (Windows CRLF), and surrounding quotes/whitespace. The
# raw grep|sed once yielded a URL prisma rejected (P1013 "scheme not recognized")
# and, under set -e, that aborted the WHOLE deploy on what is a no-op push. The
# app's own dotenv loader parses the same file fine; only this shell extraction
# choked. `tr -d` removes any stray CR / BOM bytes anywhere in the value.
DB_URL=$(grep -aE '^DATABASE_URL=' .env.production 2>/dev/null | head -1 \
  | sed -E 's/^DATABASE_URL=//' \
  | tr -d '\r' | tr -d '\357\273\277' \
  | sed -E 's/^[[:space:]]*"?//; s/"?[[:space:]]*$//')
if [ -n "${DB_URL}" ]; then
  echo "[deploy] prisma db push (additive)..."
  # NON-FATAL: additive-only (no --accept-data-loss), so a failed/skipped push
  # never risks data. Running it inside `if` also exempts it from set -e. A real
  # NEW column that fails to push would 500 until a manual push — hence the loud
  # WARN rather than a silent skip.
  if npx prisma db push --url "${DB_URL}"; then
    echo "[deploy] db push OK."
  else
    echo "[deploy] WARN: prisma db push failed (URL parse / drift). CONTINUING —"
    echo "[deploy]       push is additive-only so no data was touched. If THIS deploy"
    echo "[deploy]       introduces new columns, run 'npx prisma db push' manually."
  fi
else
  echo "[deploy] WARN: no DATABASE_URL in .env.production — skipping db push (new columns may 500)."
fi

echo "[deploy] building into ${TARGET} ..."
NEXT_DIST_DIR="${TARGET}" pnpm run build   # set -e: build fail exits here; live dir
                                           # keeps serving, ecosystem not yet flipped.

# Crash-loop guard: a build missing prerender-manifest.json (only BUILD_ID) will
# 500/crash-loop under `next start`. Verify before flipping the pointer.
if [ ! -f "${TARGET}/prerender-manifest.json" ]; then
  echo "[deploy] ABORT: ${TARGET}/prerender-manifest.json missing — partial build."
  echo "[deploy] Live dir ${CURRENT} untouched. Investigate the build, do not flip."
  exit 1
fi
echo "[deploy] manifest OK."

# Provenance stamp. Turns "what source is production serving?" from a question
# for whoever launched the build into a file read on the box. Written AFTER the
# manifest guard on purpose: a partial build must never carry a stamp, or the
# stamp starts implying "this shipped" for dirs that never did.
# The dirty-tree guard above is what makes the SHA mean anything.
{
  echo "commit=$(git rev-parse HEAD)"
  echo "branch=$(git rev-parse --abbrev-ref HEAD)"
  echo "built_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "target=${TARGET}"
} > "${TARGET}/PROVENANCE"
echo "[deploy] provenance: $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD)"

# Flip the pointer: ecosystem.config.js NEXT_DIST_DIR -> TARGET.
sed -i -E "s#(NEXT_DIST_DIR: \").next-build[0-9]+(\")#\1${TARGET}\2#" ecosystem.config.js
echo "[deploy] flipped ecosystem.config.js NEXT_DIST_DIR -> ${TARGET}"

echo "[deploy] restarting pm2 (reads new env from ecosystem.config.js)..."
pm2 restart ecosystem.config.js

# Automatic IndexNow trigger: only URLs that changed vs the last snapshot, and
# only once the live app answers 200 (never notify engines about a broken
# deploy). Never fails the deploy — IndexNow is best-effort. See docs/indexnow.md.
PORT=$(grep -oE 'start -p [0-9]+' ecosystem.config.js | grep -oE '[0-9]+' | head -1 || echo 3001)
for i in 1 2 3 4 5; do
  if curl -fsS -o /dev/null "http://localhost:${PORT}/"; then
    echo "[deploy] live app answered 200 — submitting changed URLs to IndexNow..."
    pnpm indexnow:changed || echo "[deploy] WARN: IndexNow submission failed (non-fatal)."
    break
  fi
  echo "[deploy] app not answering yet (try ${i}/5)..."; sleep 3
done

echo "[deploy] done. live = ${TARGET}.  Rollback: set NEXT_DIST_DIR back to ${CURRENT:-<prev>} and pm2 restart ecosystem.config.js"

