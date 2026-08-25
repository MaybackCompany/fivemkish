# FiveMCoach clean-launch production cutover

**Status:** operator runbook; not executed. Repository verification does not
authorize or imply a production release.

Use `docs/operations/SEARCH-CUTOVER-EVIDENCE-TEMPLATE.md` for the cutover
record. A checkbox in this runbook is an instruction, not evidence that the
action happened.

## Release and graph contract

The canonical target is the self-hosted PM2 application behind the existing
Cloudflare tunnel. Release through `scripts/deploy.sh` from the exact clean,
committed revision approved for production. Do not copy `.next`, construct a
temporary worktree, use Vercel as an implicit alternative, or rename legacy
Stripe/database identifiers for visual consistency.

The public offer is Membership, VIP, and Enterprise. Builder and Elite remain
private compatibility aliases only. Existing accounts, purchases,
subscriptions, entitlements, learning progress, credits, and billing history
must remain intact.

The current approved English minimum is **48 canonical URLs**:

- 24 records from `STATIC_SITEMAP_PAGES`;
- 16 records from `INDEXABLE_SCHOOL_LESSON_PATHS`;
- 8 records from `LAUNCH_READY_STATIC_SLUGS`.

Derive the count from the intended revision instead of copying this number into
a release decision:

```bash
node --import tsx -e "import {STATIC_SITEMAP_PAGES} from './src/lib/public-routes.ts'; import {INDEXABLE_SCHOOL_LESSON_PATHS} from './src/lib/content-index-policy.ts'; import {LAUNCH_READY_STATIC_SLUGS} from './src/lib/content-launch-policy.ts'; console.log({static:STATIC_SITEMAP_PAGES.length,lessons:INDEXABLE_SCHOOL_LESSON_PATHS.length,blog:LAUNCH_READY_STATIC_SLUGS.size,total:STATIC_SITEMAP_PAGES.length+INDEXABLE_SCHOOL_LESSON_PATHS.length+LAUNCH_READY_STATIC_SLUGS.size})"
```

The production sitemap must match the approved graph exactly, not merely meet a
floor. A reviewed dynamic article or qualified category may increase the graph
only after its source health, content approval, route disposition, baseline,
and expected count are updated in the same release. The reserved statistics
asset remains unpublished and noindex until its evidence contract passes.

## Evidence rules

- Use UTC for collection timestamps and state the reporting timezone for every
  search, analytics, log, and performance window.
- Record each source-system artifact ID or private storage path plus its
  SHA-256 hash. Do not commit raw Search Console, Bing, CDN/server logs,
  analytics, Stripe, lead, user, or payment exports.
- Redact tokens, email addresses, IP addresses, customer identifiers, payment
  details, and private URLs from screenshots and summaries.
- `unknown` means not observed or unavailable. `0` is valid only when a named
  source successfully returned a complete zero for the stated window.
- Keep indexation, ranking, citation, unlinked brand mention, crawl, referral
  traffic, conversion, and revenue as separate observations.
- An external gate closes only when its evidence ID, collection time, reviewer,
  and pass/fail result are in the cutover record.

## Owners and immutable references

Before beginning, record:

- Operator, independent reviewer, UTC start time, intended commit, branch, and
  production origin.
- Current `.deploy/live-build`, `.deploy/previous-build`, both `PROVENANCE`
  files, and the known-good rollback commit.
- Database backup identifier, backup hash where supported, and a completed
  restore-test reference.
- Stripe mode and webhook endpoint being verified.
- Exact Google Search Console property and Bing Webmaster Tools site.
- Analytics project/property, consent configuration revision, server/CDN log
  source, and field-performance source.
- Incident channel and the person authorized to trigger rollback.

## Stop conditions before deployment

Stop before any mutation if:

- The checkout is dirty, the intended revision is not committed, or another
  deploy lock/process exists.
- `.env.production` is absent, contains placeholders, or disagrees with
  `.env.production.example` for required production services.
- Either Upstash credential is absent; production auth and public API limits
  fail closed instead of falling back to process-local throttling.
- There is no complete known-good rollback build.
- The database backup or restore test is missing.
- A migration is destructive, requests data loss, or is not backward-compatible
  with the currently served build.
- Stripe products/prices, webhook signing secret, or public offer mapping do
  not match `src/lib/offer-pages.ts`.
- Any final repository gate is red for the intended revision.
- The derived graph, expected sitemap count, AI discovery graph, redirect/410
  matrix, and evidence template disagree.

## Pre-cutover repository checks

1. Disable any legacy scheduled task that invokes `scripts/auto-update.ps1`.
2. Confirm the complete environment contract, including database, Auth.js,
   Discord OAuth, Stripe, email, cron, Upstash, Turnstile, storage, analytics,
   webmaster verification, and notification destinations.
3. Confirm `FIVEMCOACH_OFFER_V3_PREVIEW` has the operator-approved production
   value. Do not enable an offer preview independently of billing and
   entitlement readiness.
4. Verify the current database schema and apply only reviewed additive
   migrations. Preserve output in the private change record.
5. Run the final repository commands from `TODO.md` on the intended revision.
6. Derive the graph count with the command above, then verify the built
   `/sitemap.xml`, RSS, canonicals, redirects, 410 routes, and AI discovery
   artifacts against that same graph.
7. Confirm no untranslated locale, checkout, auth, private, retired, thin, or
   withheld route appears in the sitemap.
8. Store command output, revision, build provenance, and artifact hashes in the
   evidence record. Local results do not close production gates.

## Deploy

1. Announce the maintenance window internally. Do not send a customer campaign.
2. Run `bash scripts/deploy.sh` from the clean committed checkout.
3. Treat every non-zero exit as a failed release, even when automatic rollback
   succeeds.
4. Record the candidate build's `PROVENANCE` file and the resulting live and
   previous build pointers.
5. Do not prune the live or rollback build during the observation period.

The deploy script remains responsible for the release lock, additive Prisma
synchronization, a fresh rotated package (`release/.next`, matching
`release/public`, and the selected scheduler/SEO runtime files), seven selected required-manifest checks, atomic
pointer promotion, serialized runtime-config and environment loading, PM2
restart of the app and release-bound scheduler, application/database health probes, build/public byte identity,
automatic rollback, and post-verification IndexNow notification.

## Day 0 production smoke test

Verify against the public production origin, not loopback alone:

- `/`, `/product`, `/solutions`, `/plans`, all four `/for/*` pages, all three
  `/plans/*` pages, `/blog`, every retained pillar, `/sample-audit`, `/school`,
  `/services`, `/contact`, and `/affiliates` return the expected rendered
  experience.
- All 48 approved sitemap URLs return 200 on the first hop, self-canonicalize,
  remain indexable, and are ordinary-HTML reachable. Record the crawl artifact
  ID, hash, start/end time, and final count.
- Desktop/mobile navigation, theme, keyboard focus return, account state,
  primary CTA destinations, and footer links work without console/network
  errors.
- Sign-up, sign-in, callback preservation, sign-out, reset-password recovery,
  role guards, and unauthenticated redirects behave correctly.
- A test Membership purchase and a test VIP purchase preserve plan, cadence,
  audience, source, webhook verification, entitlement, receipt name, account
  display, and cancellation behavior. Use test mode or a separately approved
  reversible production procedure; never manufacture a success state.
- One legacy Builder and one legacy Elite test account retain correct access
  while seeing Membership and VIP labels publicly.
- Enterprise application, contact, consent, suppression, internal routing, and
  transactional templates work without sending a marketing campaign.
- Classroom progress, account purchases, billing, credits, team invitations,
  and admin permissions remain intact for approved test accounts.
- `/api/health/ready` is healthy and private routes remain protected and absent
  from public discovery.

## External search and measurement gates

All gates below start `unknown`. Capture the required proof in the evidence
template; never infer a pass from a local test.

### 1. Production search surfaces

Close only with timestamped production fetches and hashes for `robots.txt`,
`sitemap.xml`, RSS, canonical tags, hreflang, rendered metadata/JSON-LD,
`llms.txt`, `llms-full.txt`, `ai.txt`, and public AI JSON files. The crawl must
show the expected 48-URL minimum graph (or a separately approved higher graph),
no duplicate `<loc>`, and no redirect, 410, private, untranslated, or noindex
URL in XML.

### 2. Google Search Console

Close only when the record contains:

- verified property ID, verification method, account owner, and verification
  timestamp;
- sitemap submission timestamp and submitted URL, plus the Search Console
  response/status and discovered-page count;
- dated URL Inspection evidence for every launch canonical, including inspected
  URL, verdict/index status, user-declared canonical, Google-selected canonical,
  last crawl, page-fetch result, robots/indexing allowance, referring sitemap,
  and any exclusion reason;
- a separate representative check for redirect, 410, public-noindex, and
  private/auth families; and
- query/page exports at the stated day 7 or day 28 window. Missing rows remain
  `unknown`; they are not evidence of zero demand or zero rank.

Sitemap submission is not indexation, and URL Inspection indexation is not a
ranking, visit, citation, or conversion.

### 3. Bing Webmaster Tools, IndexNow, and AI Performance

Close only when the record contains the verified Bing site ID, sitemap
submission time/status/discovered count, per-URL index or exclusion status for
the launch canonicals, and any last-crawl/page-fetch fields Bing supplies.

For IndexNow, retain the submitted canonical URL manifest hash, submission time,
HTTP response/status, per-batch result, and later Bing discovery/index evidence.
An accepted IndexNow response proves receipt only. It does not prove crawl,
indexation, ranking, citation, traffic, or removal. If the sitemap source fails,
do not submit a smaller manifest and do not advance the stored snapshot.

At day 7 and day 28, export Bing AI Performance evidence where the account
provides it: cited URL, citation count/presence, grounding query, date window,
market, and product surface. Record feature unavailability as `unknown`, not
zero citations.

### 4. Verified search and AI bot logs

Close only with a private log-export ID/hash covering the window and a redacted
summary by canonical path, HTTP status, user agent, verified provider, and UTC
last-seen time. User-agent text alone is not verification. Record the
provider-published IP/DNS verification method used at collection time and its
result for Googlebot, Bingbot, OAI-SearchBot/ChatGPT retrieval, Claude, and
Perplexity traffic when observed. An unverified or absent row stays `unknown`.

Do not treat GPTBot training crawl, a user-triggered fetch, search retrieval,
or an answer citation as interchangeable.

### 5. AI citation prompt observations

Run the fixed prompts in `docs/seo/LAUNCH-SEARCH-BASELINE.md` at day 0, 7, and
28. Record product/model, market/account mode, prompt text/version, UTC time,
answer artifact ID/hash, cited canonical URLs and citation positions, unlinked
brand mentions, and factual/limitation accuracy. A citation requires a
clickable canonical FiveMCoach URL. A mention is separate; neither is a rank,
indexed-page count, referral session, or conversion.

### 6. Consent-aware analytics, referrals, and conversions

Close instrumentation only when a consent-mode test and a consented test
journey show the seven canonical events (`view_offer`, `select_plan`,
`begin_checkout`, `purchase`, `enterprise_apply`, `lead_submit`, and
`content_cta_click`) with only their allowlisted context. Also record a denied-
consent test proving that prohibited client storage/events are not sent.

The private evidence must reconcile test journeys across canonical landing
path, first/current touch, referrer host, audience, offer, billing cadence, CTA
placement, checkout, Stripe/test application outcome, and fulfillment without
committing PII. Deduplicate purchases by verified purchase/order ID. Report AI
referral sessions by referrer/source separately from prompt citations and bot
crawls. A source with no complete consented measurement is `unknown`.

### 7. Security, authentication, and private indexing

Close only with timestamped production header captures for representative
public, auth, checkout, member, admin, API, redirect, and 410 routes. Verify
HTTPS/HSTS, CSP, frame policy, referrer policy, permissions policy, cookie
security, cache behavior, redirect safety, robots/noindex behavior, and absence
from sitemap/AI files. Add unauthenticated and authorized role-guard results,
callback allowlist checks, and a Search Console/Bing private-URL inspection
sample. Redact sessions and identities.

### 8. Performance and Core Web Vitals

Record lab runs separately from field data. Lab proof names tool/version,
device/profile, location, URL, run count, median LCP/INP proxy/CLS, and artifact
hash. Field CWV proof names CrUX/Search Console source, origin or URL scope,
28-day window, percentile, sample/availability state, and LCP/INP/CLS status.
If field data is unavailable or insufficient, state `unknown`; lab results do
not substitute for field CWV.

### 9. Legacy redirects and 410 retirement

Close only with a timestamped crawl of every declared legacy route and locale
variant. Each redirect must be one hop, preserve the approved query string,
land on a 200 indexable canonical, and avoid chains/loops. Every gone route must
return 410 with noindex and stay out of sitemap/RSS/AI files. Add day 7 and day
28 server-log counts for requests, unexpected status, and referrer; a missing
log source is `unknown`, not zero legacy demand.

## Rollback triggers and evidence

Rollback immediately if any of the following is observed and cannot be safely
isolated:

- Failed root or database-readiness health probe.
- Authentication loop, authorization bypass, or broad loss of access.
- Incorrect price, duplicate charge, failed webhook verification, or missing
  entitlement after payment.
- Existing customer access, progress, billing history, or account data loss.
- Private data/indexing exposure, secret disclosure, unsafe redirect, or
  material unhandled server errors.
- Systemic broken navigation, blank public pages, sitemap corruption, false
  IndexNow removals, or a regression blocking the primary conversion journey.

Use `docs/adr/0001-build-swap-deploy.md`: restore the recorded known-good build
pointer, restart PM2 with the approved environment, verify `/` and
`/api/health/ready`, and preserve the failed build and logs. Database rollback
is not automatic. The prior application must remain compatible with additive
forward migrations; any exception requires a separately reviewed restore.

Record the trigger time, detector/evidence ID, decision owner, prior/candidate
build pointers, commands executed, health/auth/checkout/search-surface results,
data impact, and incident follow-up. A rollback drill closes only with observed
evidence; describing the procedure is not a completed drill.

## Review windows

### Day 0

- Complete production crawl, headers/auth probes, sitemap submissions,
  IndexNow receipt, analytics consent/event checks, bot-log source check, prompt
  set, lab performance, and rollback-target capture.
- Record all unavailable external fields as `unknown` and assign an owner/date
  for recheck.

### Day 7

- Snapshot Google/Bing index/exclusion and sitemap status, Bing AI Performance
  availability, verified bot visits, prompt citations/mentions, organic/AI
  referrals, funnel outcomes, legacy redirect/410 traffic, incidents, and
  performance telemetry.
- Separate new observations from the day-0 snapshot. Repair factual, crawling,
  security, or journey defects before adding authority assets.

### Day 28

- Export complete comparable Search Console, Bing, analytics, conversion,
  verified bot, AI prompt/citation, legacy, and field-CWV windows with source
  IDs and hashes.
- Establish the first baseline; do not call a single 28-day window a trend.
- Decide which retained pages need improvement, merge, or retirement using
  evidence. Do not create mass AI pages or promise a number-one ranking.
- Review whether the statistics asset, performance benchmark, hosting-cost
  calculator, or compatibility dataset meets its evidence contract.

## Completion record

Cutover may be recorded as complete only when the production revision, health
probes, smoke tests, payment/access reconciliation, search submissions,
external-gate evidence, monitoring owners, rollback target, and unresolved
caveats are recorded and reviewed. Repository readiness, deployment success,
search submission, crawl, indexation, ranking, citation, traffic, and conversion
remain separate verdicts.
