# 1. Build-swap deploy with runtime pointer and automatic rollback

Date: 2026-06-27
Status: Accepted

## Context

The repository's canonical self-hosted model is native PM2 on Windows (`next
start -p 3001`) behind a Cloudflare tunnel. `vercel.json` remains useful only
for deployments that intentionally choose Vercel; its cron configuration does
not run on the PM2 host. `scripts/cron-runner.mjs` is the scheduler for the PM2
model.

The PM2 scheduler currently runs abandoned-cart recovery, event reminders,
scheduled-blog promotion, lifecycle triggers, health scores, Discord role
refresh, Soro RSS sync, and the SEO health script. When a new cron route is
added, wiring it into `scripts/cron-runner.mjs` is part of making the feature
operational. `vercel.json` is not the source of truth for this host.

Each rotated directory is a complete release package:

```text
.next-build<N>/release/.next   compiled Next application
.next-build<N>/release/public  matching static and AI-discovery snapshot
.next-build<N>/release/scripts selected scheduler and SEO runtime dependencies
.next-build<N>/release/src     selected scheduler policy data
```

The build uses `NEXT_DIST_DIR=.next-build<N>/release/.next`. PM2 starts the
matching `release` directory, loads `.env.production` from the checkout through
Node's `--env-file`, and passes the serialized runtime config stored in that
build's `required-server-files.json`. No symlink or mutable checkout `public/`
directory participates in serving a selected release. The PM2 scheduler also
runs from that release, so app and cron policy rotate and roll back together.

The live build must be explicit and roll-back-able without turning operational
state into a tracked source edit.

Two forces make in-place builds impossible:

1. **Windows file lock** — pm2 holds the in-use build dir open while serving;
   it cannot be overwritten or renamed. An atomic build-to-staging + rename
   fails even after `pm2 stop`.
2. **Concurrent builds** — two agent sessions building the same `.next`
   simultaneously corrupted it and caused a 502 (tunnel up, no upstream).

The old `scripts/deploy.sh` predated `NEXT_DIST_DIR`: it ran a bare
`pnpm build` (→ `.next`) then `pm2 restart`. With the ecosystem now pinned to
`.next-build173`, that built `.next` but kept **serving the stale 173** — a
silent no-op deploy. Code contradicted the live config.

## Decision

Deploy by **build-swap**:

1. Build directly into a fresh `.next-build<N>/release/.next` directory. This avoids Windows
   symlink privileges and keeps the in-use release immutable.
2. After `prebuild` has regenerated AI discovery, copy the final `public/` tree
   and the scheduler's selected runtime files into the same release package.
3. Verify five required JSON manifests (including serialized runtime config),
   two public build manifests, a non-empty release `public/llms.txt`, and the
   physical scheduler/runtime files.
4. Atomically write the fresh directory name to ignored runtime state at
   `.deploy/live-build`.
5. `pm2 restart ecosystem.config.js --update-env` so the serve phase reads that
   pointer and the selected build's config, environment, and public snapshot.
6. Probe both `/` and the database-backed `/api/health/ready` route. The first
   is liveness; the second performs only a minimal database query and returns no
   dependency details.
7. Prove the origin serves the selected build/public bytes and canonical search
   surfaces. If restart, health, or this identity gate fails, restore the
   previous pointer, restart PM2, verify it, and exit non-zero.

`scripts/deploy.sh` implements this behind an atomic `.deploy/lock` directory so
two builds never collide. It refuses a dirty checkout, requires a complete
previous build before starting, and treats a missing/failed Prisma schema sync
as a release failure. It never supplies Prisma's `--accept-data-loss` flag.

`ecosystem.config.js` reads `.deploy/live-build` and applies the shared complete
release contract before starting it.
During migration from the old tracked pointer, a missing runtime pointer falls
back to the newest complete rotated build. A present but invalid pointer fails
closed.

## Consequences

- **Rollback is automatic after a failed promotion**: the deploy restores the
  former `.deploy/live-build` value and verifies it after PM2 restart. Both the
  web app and `fmc-cron` resolve from that restored release.
- **Manual rollback is explicit**: write the known build name stored in
  `.deploy/previous-build` to `.deploy/live-build`, then run
  `pm2 restart ecosystem.config.js --update-env`, verify both health URLs, and
  run `QA_DIST_DIR=<restored-build> pnpm seo:urls http://127.0.0.1:3001`.
- Build dirs accumulate on disk (`.next-build<N>`); prune old ones manually.
- `.deploy/` is ignored runtime state. A deploy leaves tracked files unchanged.
- Prisma schema sync is release-blocking. A missing URL, unsafe drift, prompt,
  or database error stops before build promotion.
- The schema can move forward before a later build failure. Changes accepted by
  `prisma db push` must therefore remain backward-compatible with the currently
  served build. Destructive schema changes require a separately reviewed
  expand-and-contract migration, not this script.
- The rollback target is preserved until a later successful release. Do not
  prune the live or `.deploy/previous-build` directory.
- `scripts/auto-update.ps1` is fail-closed. The former scheduled reset/pull/build
  workflow bypassed these gates and must remain disabled; source update and
  release promotion are separate operator decisions.

## Alternatives considered

- **Build `.next` in place, restart** (old `deploy.sh`): blocked by the Windows
  lock; and with a pinned `NEXT_DIST_DIR` it serves the stale dir. Rejected.
- **Atomic build-to-staging + rename**: rename fails while pm2 holds the dir
  locked. Rejected.
- **Mutating `ecosystem.config.js` on every release**: made the canonical
  checkout dirty, obscured the selected source revision, and could block the
  next deploy. Rejected in favor of ignored runtime state.
- **Homepage-only health check**: can pass while Prisma-backed application
  routes fail. Rejected in favor of one application liveness probe and the
  narrow database readiness probe.
- **Vercel**: supported only as an explicitly chosen alternative deployment
  model. It is not silently combined with the PM2 runtime contract.

## Operator verification

### First-host bootstrap

The normal deploy deliberately requires a known-good rollback target. On a new
host, create and verify that first target once before using the deploy script:

```bash
IFS= read -r -s -p "DATABASE_URL: " DATABASE_URL; echo; export DATABASE_URL
CI=1 pnpm exec prisma db push
unset DATABASE_URL
NEXT_DIST_DIR=.next-build1/release/.next pnpm run build
cp -R public .next-build1/release/public
mkdir -p .next-build1/release/scripts/lib .next-build1/release/src/lib
cp scripts/cron-runner.mjs scripts/check-seo-urls.mjs .next-build1/release/scripts/
cp scripts/lib/runtime-build.mjs scripts/lib/build-contract.js .next-build1/release/scripts/lib/
cp src/lib/legacy-redirects.ts .next-build1/release/src/lib/
node scripts/lib/build-contract.js .next-build1
mkdir -p .deploy
printf '%s\n' .next-build1 > .deploy/live-build
pm2 start ecosystem.config.js
curl --fail http://127.0.0.1:3001/
curl --fail http://127.0.0.1:3001/api/health/ready
QA_DIST_DIR=.next-build1 pnpm seo:urls http://127.0.0.1:3001
```

Run this only from the clean committed revision intended for the first release.
If either probe fails, stop the new process and diagnose it; there is no earlier
build to restore during bootstrap.

Before running a production release:

1. Confirm `.env.production` was produced from the current documented contract
   and contains no placeholder values.
2. Disable any legacy Scheduled Task that invokes `scripts/auto-update.ps1`.
3. Confirm the current name in `.deploy/live-build`, or the migration fallback,
   is a complete build and is not scheduled for pruning.
4. Run `bash scripts/deploy.sh` from a clean committed checkout.
5. Treat any non-zero exit as a failed release, even if rollback succeeds.
6. Record the `PROVENANCE` file from the selected build in the change record.
