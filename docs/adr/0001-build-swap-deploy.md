# 1. Build-swap deploy (fresh NEXT_DIST_DIR, not in-place `.next`)

Date: 2026-06-27
Status: Accepted

## Context

The site is served by native pm2 on Windows (`next start -p 3001`), fronted by a
cloudflared tunnel — not Vercel. Deploys happen on the box itself.

Next.js serves and builds from a `distDir`. `next.config.ts` `resolveDistDir`
resolves it per phase:

- **build** → `NEXT_DIST_DIR` if set, else `.next`.
- **serve** (`next start`) → `NEXT_DIST_DIR` if set, else the newest
  `.next-build<N>` on disk (a guard so a bare `pm2 restart` that loses the
  ecosystem env still serves a real, fully-styled build instead of an empty `.next`).

`ecosystem.config.js` pins `NEXT_DIST_DIR` to the live build dir (e.g.
`.next-build173`), so the served dir is explicit and roll-back-able.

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

1. Build into a **fresh** `.next-build<N>` dir: `NEXT_DIST_DIR=.next-build<N> pnpm build`.
2. Verify `.next-build<N>/prerender-manifest.json` exists (a flaky `/pt-BR/checkup`
   static export once produced a dir with only `BUILD_ID`, which crash-loops
   under `next start`).
3. Flip `ecosystem.config.js` `NEXT_DIST_DIR` → the fresh dir.
4. `pm2 restart ecosystem.config.js` so the serve phase reads the new env.

`scripts/deploy.sh` implements exactly this, serialised behind an atomic
`.deploy.lock` (mkdir) so two builds never collide. The live dir keeps serving
until step 4, so a failed build never takes the site down.

## Consequences

- **Rollback is instant + cheap**: point `NEXT_DIST_DIR` back to the previous
  dir and `pm2 restart ecosystem.config.js`. No rebuild.
- Build dirs accumulate on disk (`.next-build<N>`); prune old ones manually.
- The deploy edits a tracked file (`ecosystem.config.js`) on every ship — expected.
- DB schema changes are a **separate** prerequisite, not part of this flow: the
  generated Prisma client expects committed schema columns, so any build off a
  branch that added columns will 500 the shared routes until those columns are
  applied to prod (additive `ALTER … ADD COLUMN IF NOT EXISTS`, see
  `scripts/_apply-*-cols.ts`). Run the column apply **before** the build-swap.

## Alternatives considered

- **Build `.next` in place, restart** (old `deploy.sh`): blocked by the Windows
  lock; and with a pinned `NEXT_DIST_DIR` it serves the stale dir. Rejected.
- **Atomic build-to-staging + rename**: rename fails while pm2 holds the dir
  locked. Rejected.
- **Vercel**: hosting is cloudflared + local pm2 by design; not in scope here.

