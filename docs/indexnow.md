# IndexNow

IndexNow lets us notify participating search engines (Bing, Yandex, Seznam, and
the `api.indexnow.org` aggregator that fans out to the rest) the moment a public
page is created, updated, or removed, instead of waiting for a crawl.

**IndexNow does not guarantee indexing.** It only tells engines a URL changed;
each engine still decides whether to crawl and index. Bing feeds ChatGPT Search
and Copilot citations, so this is our fastest path to AI-search visibility.

## Architecture

fivemcoach.com is a Next.js app served by `pm2` behind a Cloudflare tunnel (not
Vercel, not Cloudflare Workers). Content lives in the repo (static blog registry
+ pillars + compatibility pages) and in the database (Blog OS). The real
"content changed" event is therefore a **production deploy**, so submission is a
diff-based post-deploy step, not a per-request webhook.

| Piece | Path |
| --- | --- |
| Typed client (validation, batching, retry) | `src/lib/indexnow.ts` |
| Tests (mocked fetch, no real submissions) | `src/lib/indexnow.test.ts` |
| Submit CLI (`--sitemap` / `--changed` / URLs) | `scripts/indexnow-submit.ts` |
| Verify CLI | `scripts/indexnow-verify.ts` |
| Auto-trigger (release-identity-gated, changed-only) | `scripts/deploy.sh` |
| Hosted key file | `public/<INDEXNOW_KEY>.txt` |
| Diff snapshot (gitignored) | `.indexnow-manifest.json` |

Everything routes through `submitUrls()` in `src/lib/indexnow.ts` — the CLIs and
the deploy trigger share one validation + submission path.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `INDEXNOW_KEY` | The IndexNow key. Falls back to the currently hosted key if unset, so a missing var never breaks a deploy. Managed as config, not a password; never expose via `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin, e.g. `https://fivemcoach.com` (non-www, no trailing slash). Also drives the sitemap and SEO metadata. |

See `.env.example`.

## The key file

A UTF-8 file named `<INDEXNOW_KEY>.txt`, containing exactly the key (no quotes,
no HTML, no trailing text), is served from `public/` at:

```
https://fivemcoach.com/<INDEXNOW_KEY>.txt
```

It must return `200 text/plain`, must not redirect to a login page, and must not
be localized under `/en`. The proxy matcher (`src/proxy.ts`) excludes `.txt`, so
middleware never touches it. Verify with `pnpm indexnow:verify`.

If you rotate the key: change `INDEXNOW_KEY`, add the new `public/<key>.txt`,
deploy, then run `pnpm indexnow:verify`. Keep the old file until engines pick up
the new one.

## How submissions happen

Automatic, on every production deploy (`scripts/deploy.sh`): only after the PM2
restart, application and database health probes, exact served candidate/public
byte identity, and canonical `seo:urls` smoke all pass, `pnpm indexnow:changed`
submits URLs that changed versus the last snapshot. The first `--changed` run
writes a baseline and submits nothing, avoiding a mass re-ping.

`pnpm seo:indexnow` is a separately authorized manual full submission. Never
run it during pre-smoke or use it to compensate for a failed release gate.

URL hygiene applied to every submission (`src/lib/indexnow.ts`):

- HTTPS only, canonical host only (rejects `www` and foreign domains)
- fragments and tracking params stripped, trailing slash normalized, duplicates removed
- private/admin/account/auth/checkout/api/dashboard routes and static assets excluded (shared `PRIVATE_PATHS` registry)
- batched, timed out (10s), retried on `429`/`5xx` with exponential backoff, never retried on `400`/`403`/`422`
- skipped when `NODE_ENV !== "production"` unless forced (CLIs force by intent)
- never throws: a transient IndexNow failure cannot break a deploy

## Commands

```bash
# Verify config + live key file (safe, no submissions). Optionally check a URL.
pnpm indexnow:verify
pnpm indexnow:verify -- https://fivemcoach.com/blog/<a-real-slug>

# Submit specific real URLs (use ones that return 200):
pnpm indexnow:submit -- https://fivemcoach.com/blog/<a-real-slug>

# Submit only what changed since the last snapshot (what the deploy runs):
pnpm indexnow:changed

# Manual full submit of every bare-English sitemap URL (also refreshes the snapshot baseline):
pnpm seo:indexnow

# Preview any submit without calling IndexNow:
pnpm indexnow:submit -- --dry-run https://fivemcoach.com/plans/membership
```

Pass real URLs — submitting a URL that 404s wastes the engine's crawl and can
look like spam.

## Deletions

For removed content, make the public URL return `404` (or `410` where a
permanent gone is intended), then submit that URL so engines recrawl and drop it.
The `--changed` diff submits URLs that disappeared from the sitemap automatically.

## Testing locally without contacting IndexNow

`src/lib/indexnow.test.ts` mocks `fetch`, so `pnpm test` never sends a real
submission. For a manual dry run use `--dry-run` (builds the payload, no network).
`submitUrls()` also skips automatically when `NODE_ENV !== "production"` unless
forced.

## Diagnosing responses

| Status | Meaning | Action |
| --- | --- | --- |
| `200` / `202` | Accepted | None |
| `400` | Invalid request format | Check the payload shape; not retried |
| `403` | Invalid key or key file unreachable | Run `pnpm indexnow:verify`; confirm `public/<key>.txt` is live |
| `422` | Host mismatch / URL ownership / schema | Ensure every URL uses the exact canonical host (no `www`); not retried |
| `429` | Rate limited | Retried with backoff; reduce submission frequency |
| `5xx` | Temporary provider error | Retried with backoff |

## Verifying received URLs

In [Bing Webmaster Tools](https://www.bing.com/webmasters) → your site → IndexNow,
you can see submitted URL counts and any errors. Submissions can take time to
appear.

## Cloudflare Crawler Hints

Cloudflare's Crawler Hints can also emit IndexNow signals. To avoid duplicate
notifications, **keep Cloudflare Crawler Hints disabled** (Dashboard → Caching →
Configuration → Crawler Hints) since this app-level integration already submits
precise changed-URL sets. If you prefer Cloudflare to own IndexNow, disable this
integration instead — do not run both.
