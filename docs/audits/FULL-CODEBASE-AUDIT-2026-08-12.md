# FiveMCoach full codebase audit and remediation report

**Date:** 2026-08-12

**Repository:** `MaybackCompany/fivemkish`

**Scope:** public website, landing, SEO, GEO and AI discoverability, authentication, billing, store, classroom, dashboard, calendar, blog CMS, lead capture, service tickets, admin, CRM, deployment and operational configuration.

**Remediation scope:** local repository only. No production deployment, commit, push, DNS change, Search Console action, database mutation or third-party account change was performed.

## Executive verdict

FiveMCoach is already indexed by Google. The observed discoverability problem was not a blanket crawler block. It was an inconsistent public graph: retired `/en` links, authored 404s, contradictory product and entity descriptions, a stale production build, and machine-readable data that did not always match the page or checkout.

Those source-level defects have now been repaired locally. The public graph uses canonical routes, the active offer is again Builder / Elite / Enterprise and derives visible prices from the same engine used by checkout, unsupported AI and review-credit claims were removed from active public surfaces, and the FiveMCoach, Quasar and Kishi entities have one consistent relationship. This improves technical indexability and citability; it cannot guarantee rankings before the corrected revision is deployed and recrawled.

The security review found two initial critical billing chains and several further payment, authorization and lifecycle defects during adversarial re-review. The local fixes now cover guest account takeover, replayed free lifetime grants, unpaid tier elevation, stale access after downgrades, replayed lifetime upsells, cross-provider refund and upgrade races, refund-versus-fulfillment races, and Whop events acknowledged without delivery. Focused regression tests were added for each class.

The complete local verification gate now passes. A final adversarial review found no remaining concrete P0 or P1 issue in the audited payment, refund, dispute and access-elevation paths. Production is intentionally unchanged. Release still requires an operator to configure the documented environment, choose and test an immutable Twenty image digest, verify backups, and deploy the intended committed revision through the canonical path.

## Remediation outcome

### Security, payments and access

- Guest checkout now reuses only a provably bare guest account and requires a server-side guest marker before auto-login.
- A raw zero-total lifetime PaymentIntent no longer bypasses Stripe redemption semantics. Promotion restrictions fail closed.
- Purchase fulfillment uses conditional state transitions and compensates grants, tickets, roles and commissions when a refund or dispute wins a race.
- Lifetime refund handling selects the actual lifetime purchase even when the same PaymentIntent also contains order-bump rows.
- Dispute restoration verifies the complete payment lineage before restoring access.
- Stripe and Whop upgrades share a payment-level lock and reject a source that was already refunded or disputed.
- Lifetime upsells use a stable immutable idempotency identity, a database lock and a durable pre-charge claim, so replay cannot create another charge.
- Subscription upgrades do not grant elevated access until payment is confirmed; downgrade targets must actually be lower and access is recomputed from all durable sources.
- Whop paid events return a retryable failure when email, plan mapping or local tier data is insufficient for durable fulfillment.
- Direct legacy CRM access grants were disabled in favor of the durable access-management flow.

### Authorization and workflow integrity

- Team invitations require the signed-in email, atomically claim the token, lock the owner and enforce seats inside the same critical section.
- Service tickets require an owned completed eligible purchase and cannot mutate a completed or cancelled ticket.
- Saved lessons apply the same publication, archive and entitlement rules on create and read; stale bookmarks can still be removed.
- Archived courses cannot be republished or returned to student catalog and detail views.
- Uploads now bind signed size and key constraints, validate stored size, MIME and magic bytes, and delete invalid objects.
- Intake routes bound input size and shape, reject prototype-pollution keys, normalize enums and enforce exact session ownership.
- Blog paragraph HTML is sanitized on write and again on render.
- Lead capture requires affirmative consent, preserves article attribution, truthfully resends repeated assets and reports transport failure.
- Recurring events expand bounded daily, weekly and monthly rules, honor exclusions, and deduplicate reminders by occurrence.
- Scheduled blog publication has an authenticated promotion route and is included in the canonical hourly job runner.

### SEO, GEO and product truth

- Canonical and hreflang helpers replaced raw locale concatenation on learn, blog, author and category templates.
- Sixty-eight authored lesson links were migrated to `/school/lessons/*`; retired lesson URLs now redirect permanently.
- Dead blog and toolkit links were retargeted, and link automation now audits authored public destinations.
- Non-live locales receive explicit `noindex` metadata rather than user-agent-dependent ambiguity.
- Structured-data script serialization now escapes script-breaking characters for CMS, store, services and lesson values.
- Public pricing, Product schema and checkout once again describe the same Builder / Elite / Enterprise offers and charged price engine. The Monthly / Annual / VIP hypothesis remains non-commercial and must stay behind the existing evidence gate.
- The public landing no longer claims an unshipped FiveM AI product, unsupported quotas, review credits or an unverified aggregate rating.
- `llms.txt` and `llms-full.txt` now describe the current product and service boundaries truthfully.

### Operations and supply chain

- The canonical deploy requires a clean source tree, blocking Prisma synchronization, complete build manifests, PM2 restart with the promoted build, application and database readiness probes, and verified rollback to the last complete build.
- Runtime build pointers live in ignored `.deploy/`; Next and PM2 skip incomplete rotated builds.
- The unsafe PowerShell reset/pull updater is fail-closed and deprecated.
- Twenty server and worker require the same immutable image digest, with staging, backup, migration and rollback steps documented.
- CI actions are pinned to verified commit SHAs.
- Production dependencies were upgraded and `pnpm audit --audit-level low` returned no known vulnerabilities after the dependency changes.
- PostHog is wired through the existing consent-gated analytics provider and reverse proxy; no second analytics stack was added.

## Evidence and limitations

- The initial inventory covered 1,313 source files, 135 page routes, 178 API routes, 87 Prisma models, 87 tests, 208 public assets, 95 scripts and 68 content files through targeted inventories and control-flow review. Those counts are a historical starting point; remediation added routes and tests.
- Compared the dirty local checkout with the public production site. Production is still serving an older landing and some older generated route output, so local code and live behavior are explicitly separated below.
- Live checks covered robots, sitemap, canonical and hreflang output, representative structured data, redirects, search results and representative public routes.
- No production database credentials were present locally. Findings that depend on live database contents or environment values are labelled operational/configuration risks rather than claimed runtime failures.
- Existing user edits were preserved. This audit does not treat an uncommitted redesign as deployed behavior.

## Initial baseline verification (historical)

This table records the repository state before the remediation summarized above. It is evidence of the starting point, not a claim about the final local revision.

| Check | Result | Evidence |
|---|---|---|
| TypeScript | Pass | `pnpm typecheck`, 3.63 seconds |
| ESLint | Pass with 28 warnings | `pnpm lint`, 18.13 seconds |
| Unit/integration tests | Fail | 635 of 638 passed; three assertions reflect current copy/i18n drift |
| Localized route pairs | Pass | 16 route pairs |
| i18n key/placeholder integrity | Pass | 1,441 English keys, no missing placeholders |
| Route-link static check | Pass, insufficient coverage | 316 routes and 791 hrefs checked, but authored MDX/CMS destinations are not resolved against public routes |
| Production sitemap | Pass | 232 unique URLs, all first-hop 200 and indexable |
| Production robots | Pass | Public routes and major search/AI crawlers allowed; private areas blocked |
| IndexNow implementation | Pass | Canonicalization, key file and deploy trigger are present |

The three initial failures were not application crashes. Two asserted retired homepage copy, and one detected that new English-shadow text exceeded its recorded baseline. They were triaged as expectation and localization-drift work for the final verification gate, not as justification for a blind baseline increase.

## Final verification gate

**Status:** Passed locally. Production remains unchanged.

| Check | Final result | Evidence |
|---|---|---|
| TypeScript | Pass | `pnpm typecheck` completed with no errors |
| ESLint | Pass with 27 warnings | `pnpm lint` completed with zero errors; remaining warnings are non-blocking unused-symbol, hook-dependency, image and project-style findings |
| Unit/integration tests | Pass | `pnpm test`: 102 test files and 828 tests passed |
| Localized routes, i18n and links | Pass | 6 localized paths / 16 pairs; 4 locales / 1,441 English keys with no orphan or placeholder mismatch; 318 routes / 793 hrefs checked |
| Production build | Pass | Next.js 16.2.11 compiled successfully and generated 1,737 of 1,737 static pages; `/sitemap.xml` remains dynamic so database-backed entries fail soft without production credentials |

## Historical findings record

The findings below preserve what the audit discovered and why each issue mattered. They are not a description of the current local source. Where a local fix has been applied, its status is stated explicitly. Production remains unchanged until the corrected revision is deployed and verified.

## Critical findings (historical)

### P0-1: Guest checkout can take over an existing OAuth account

**Status:** Resolved in the local repository. Production deployment and live verification remain pending.

**Verified exploit chain**

- `src/lib/guest-checkout.ts` treats every enabled user with `passwordHash = null` as a reusable guest.
- Discord/OAuth accounts also have no password hash.
- Public billing intent routes bind the new purchase to that reused user.
- `src/app/api/billing/intent/return/route.ts` creates a database session after a recent successful intent when the owner is passwordless.

An attacker who knows a Discord-only user's email can start a guest checkout with that address, pay for an item, return with the valid Stripe client secret and receive a session for the victim. If the victim is an administrator, this becomes an administrator-account takeover.

**Local remediation applied**

- Guest reuse is limited to a provably bare guest with no conflicting identity, privilege or durable access.
- Guest-originated intents carry a server-side marker that is required before return-time auto-login.
- Return handling rechecks identity state so an account claimed during payment cannot be taken over.
- Regression coverage now includes OAuth users, privileged passwordless users, abandoned guests and missing guest-intent markers.

### P0-2: A single 100% wheel code grants unlimited lifetime accounts

**Status:** Resolved in the local repository with fail-closed redemption behavior. Production deployment and live verification remain pending.

**Verified exploit chain**

- The mystery wheel mints a Stripe promotion code with `max_redemptions: 1`.
- Lifetime checkout applies coupon arithmetic manually to a raw PaymentIntent.
- When the total reaches zero, it skips Stripe and directly calls `grantLifetimeAccess`.
- Manual grants never increment Stripe's `times_redeemed`; no local redemption ledger or Purchase row is written.

A won or leaked 100% code can therefore be replayed against arbitrary guest emails during its validity window for unlimited lifetime memberships.

**Local remediation applied**

- Zero-total lifetime grants no longer bypass Stripe redemption semantics.
- Promotion restrictions are evaluated fail closed rather than inferred from coupon arithmetic.
- Lifetime fulfillment uses durable, idempotent state before access is granted.
- Replay, concurrency and restriction regressions are covered by focused tests.

## High-priority findings (historical)

### Security and authorization

| ID | Finding | Initial impact | Local status | Primary evidence |
|---|---|---|---|---|
| P1-1 | Service-ticket POST bypassed closed-ticket state and canonical delivery entitlement | A customer could overwrite a completed/cancelled ticket and open tickets from non-completed or ineligible purchases | Resolved locally | `src/app/api/services/tickets/route.ts` |
| P1-2 | Recurring events were stored but never expanded | Later occurrences, exceptions and reminders did not work; `sendReminder=false` was ignored | Resolved locally for bounded daily, weekly and monthly rules; advanced recurrence remains a documented residual | `src/app/api/events/route.ts`, `src/app/api/cron/event-reminders/route.ts` |
| P1-3 | Lead-magnet consent was cosmetic | A visitor could uncheck consent and still be saved and emailed | Resolved locally | `LeadMagnetBlock.tsx`, `/api/leads` |
| P1-4 | Repeat lead requests claimed delivery without sending | Existing leads received a success message but no new asset; attribution was lost | Resolved locally | `src/app/api/leads/route.ts` |
| P1-5 | Deployment could publish an incompatible or dead build and report success | Failed schema sync or failed health probes did not stop or roll back release | Resolved in the canonical local deploy path; production configuration and release verification remain external | `scripts/deploy.sh` |

### SEO, indexing and GEO

| ID | Finding | Initial impact | Local status | Evidence |
|---|---|---|---|---|
| P1-6 | Templates emitted retired `/en` URLs | Redirect dilution, stale Google URLs and conflicting JSON-LD entities | Resolved locally with canonical locale helpers and updated audit seeds | 77 distinct retired targets initially found |
| P1-7 | Authored content contained a large 404 graph | Crawlers and users hit missing destinations | Resolved locally with migrated lesson links, permanent historical redirects and retargeted authored links | 68 `/lessons/*` links across 35 MDX files and three missing blog slugs initially found |
| P1-8 | Live `/school` differed from current source | Production emitted double `/school/school/*` paths and `/toolkit` | Source repaired locally; live divergence remains until deployment | Live HTML versus current `school/page.tsx` |
| P1-9 | Product truth differed across landing, company, pricing and AI files | Search and AI systems could not resolve a stable offer | Resolved on active local public surfaces; hypothesis copy remains gated and dormant | Initial landing, production and llms comparison |
| P1-10 | FiveMCoach, Quasar and Kishi entities were inconsistent | Weak brand entity consolidation and contradictory ownership/provenance | Resolved locally with one consistent entity relationship | Initial Organization, Person and company-page evidence |
| P1-11 | Review aggregate lacked traceable provenance | Trust and structured-data risk | Unsupported active public rating claims and aggregate schema removed locally | Initial homepage and company-page comparison |

The public AI crawler layer itself is healthy. GPTBot, OAI SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended and other relevant agents are allowed, and both `llms.txt` endpoints return 200. The GEO problem is stale and contradictory content, not crawler denial.

## Medium-priority findings (historical and residual)

### Member, classroom and content lifecycle

1. **Saved lessons bypassed publication and entitlement checks.** Guessed or previously known lesson IDs could expose metadata for draft/paid content after downgrade. **Status:** resolved locally by applying publication, archive and entitlement rules on create and read while retaining removal access for stale bookmarks.
2. **Archived courses could be republished and returned by student APIs.** **Status:** resolved locally by rejecting archived publication and excluding archived courses from student catalog/detail reads.
3. **Scheduled blog posts became public without becoming published.** They accrued no views and remained absent from admin analytics. **Status:** resolved locally with an authenticated promotion route and canonical scheduled runner.
4. **Inline CMS conversion blocks lost article attribution.** **Status:** resolved locally by preserving article attribution through lead/newsletter payloads.
5. **Verification resend reported success before the request succeeded.** **Status:** resolved locally by awaiting the response and starting cooldown only after success.

### SEO and content quality

1. Non-live locales could receive different routing by user agent, and child metadata could erase the expected `noindex`. **Status:** resolved locally with explicit noindex metadata and one URL policy.
2. SEO audit scripts seeded retired `/en` URLs and measured redirects instead of canonical pages. **Status:** resolved locally by seeding canonical bare-English routes and checking for retired `/en` output.
3. `llms-full.txt` was not materially fuller or generated from canonical product facts, and both llms files contained stale tier names and claims. **Status:** stale claims and tier descriptions were corrected locally; automatic generation remains a maintainability improvement rather than a release blocker.
4. Learn pages lacked strong source, reviewer and date signals despite otherwise useful answer-first content. **Status:** remains a content-quality follow-up; no unsupported authorship or review signal was invented.
5. Testimonials were repeated three times in server HTML for animation, producing noisy evidence for search and AI crawlers. **Status:** remains a semantic-rendering follow-up unless final browser verification proves the duplicate markup was removed elsewhere in the concurrent redesign.
6. Two indexable First Sale Blueprint pages shared the same title despite different intents. **Status:** remains a metadata follow-up unless final route verification proves distinct titles.
7. The sampled production homepage was dynamic, roughly 527 KB uncompressed and mostly uncached at the CDN. **Status:** remains a live performance and caching measurement task after deployment; it was not treated as a confirmed indexing block.

### CRM, admin and operations

1. CRM LTV sorting scanned only 5,000 users while reporting the uncapped total, creating false pagination and incomplete rankings. **Status:** resolved locally.
2. Admin ticket tab counts were derived from the already filtered list, so other tabs incorrectly showed zero. **Status:** resolved locally.
3. Event mutations accepted malformed dates, duration, timezone, RRULE and URLs, and mapped every update failure to 404. **Status:** local validation and error mapping were hardened; advanced recurrence semantics remain a documented residual.
4. Twenty CRM used mutable `latest` images for both server and worker. **Status:** configuration now requires one immutable digest and documents staging, backup, migration and rollback, but the operator must still select and test the real digest and restore procedure.
5. `.env.production.example` documented obsolete Clerk variables and omitted required Upstash, classroom, R2 and Twenty configuration. **Status:** reconciled locally; real production values remain external.
6. Repository comments declared a Tool schema migration unapplied while the dashboard hid failures behind an empty result. **Status:** live schema and readiness behavior still require operator verification against the production database.
7. The deployment script edited tracked `ecosystem.config.js`, making the next canonical deployment dirty by design. **Status:** resolved locally by moving runtime state outside tracked source.
8. `Caddyfile`, PM2 port settings and Vercel cron configuration described different deployment models. **Status:** the local operational contract was reconciled; the operator must choose and apply the intended edge/tunnel topology in production.

## Verified strengths

- All 232 sitemap URLs returned first-hop 200 with a title, description, canonical, H1 and language.
- Public pages render primary content and JSON-LD in initial HTML without requiring client JavaScript.
- Representative JSON-LD blocks parse successfully.
- Live English, Spanish and French canonical/hreflang clusters are reciprocal.
- Unknown public paths return a real 404 to crawlers.
- HTTPS, HSTS, CSP, frame protection, MIME protection, referrer policy and permissions policy are present.
- Private/admin/API routes are intentionally excluded from public crawl paths.
- The codebase has meaningful tests around billing, webhooks, localization, routes and content rather than relying only on manual QA.

## Executed repair plan

All five phases below were executed in the local repository. They do not become production remediation until the intended revision is deployed through the canonical path and the live checks pass.

### Phase 1: containment, completed locally

- Closed both P0 billing chains and added targeted regression coverage.
- Corrected ticket mutation authorization and classroom archive gates.
- Added publication and entitlement checks to saved lessons.

### Phase 2: canonical public graph, completed locally

- Replaced raw locale concatenation with canonical locale helpers.
- Rewrote authored lesson links to `/school/lessons/*` and added historical redirects.
- Retargeted missing blog links and retired `/toolkit` destinations.
- Made noindex explicit for non-live locales.
- Updated SEO automation to crawl canonical URLs and fail on retired `/en` links.

### Phase 3: product/entity truth, completed locally

- Removed unshipped FiveM AI and unimplemented entitlement claims from active public copy and schema.
- Preserved the Phase-1 commercial activation gate and restored canonical Builder / Elite / Enterprise pricing and checkout behavior.
- Consolidated the Kishi Person identity and FiveMCoach/Quasar relationship.
- Removed unsupported aggregate-review claims and schema pending traceable provenance.
- Rewrote llms files from stable, truthful product facts.

### Phase 4: workflow integrity, completed locally

- Repaired lead consent, repeated delivery and article attribution.
- Implemented bounded recurring-event expansion and occurrence-level reminder deduplication.
- Added transactional scheduled-post promotion.
- Fixed resend feedback and admin aggregate counts.

### Phase 5: release reliability, completed locally

- Made schema synchronization and health checks release-blocking.
- Added rollback to the previous complete known-good build.
- Moved runtime build state out of tracked source.
- Required an immutable CRM image digest and documented the production environment, backup, migration and rollback contract.

## Known residuals and external actions

- **Production is not remediated yet.** All fixes and evidence in this report apply to the local repository. No commit, push, deployment, database migration, DNS change or platform mutation was performed.
- **Search and live environment work remains external.** Google Search Console, Bing Webmaster Tools, DNS, Cloudflare, live environment variables and production database state require owner access and post-deployment verification.
- **Twenty operations require an operator.** Select and stage-test a real immutable image digest, verify backup and restore, configure `CRON_SECRET` and the operations webhook, disable any legacy scheduled task, and choose the intended tunnel or Caddy edge topology.
- **Recurrence remains deliberately bounded.** Daily, weekly and monthly expansion is supported, but advanced RRULE combinations, `UNTIL` edge cases and daylight-saving transitions need deeper calendar-specific coverage before broader claims.
- **Upload hardening is not a media-sanitization pipeline.** Size, key, MIME and magic bytes are validated, but images are not re-encoded or stripped of metadata. Short signed-URL replay and orphan-object reconciliation remain defense-in-depth follow-ups.
- **Pending subscription payment communication is webhook-dependent.** Access remains unchanged until payment is confirmed, but a pending-payment confirmation email is not guaranteed before the provider webhook completes.
- **One invalid captured Stripe upgrade delta can require manual reconciliation.** The local logic blocks incorrect access and reuse, but it does not automatically refund an already captured invalid delta. Operations must identify and reconcile any such historical payment.
- **Some won disputes require deliberate operator reconciliation.** Credited lifetime access is restored automatically only when every linked payment is canonically paid. Won Stripe subscription and Whop disputes remain revoked with a durable `manual_review` state until an operator verifies provider state and either restores access or refunds the customer.
- **Dormant offer copy remains technical debt.** Older offer and PlanFinder copy is not rendered on the active public path and does not control checkout, but should be removed or explicitly archived in a later cleanup.

### Platform follow-up after a verified deployment

These require owner/platform access and cannot be proven from source alone:

1. Confirm the active Google Search Console Domain property and DNS verification.
2. Submit the current sitemap and inspect `/`, `/en`, `/blog`, one migrated blog post, one learn page and `/school`.
3. Monitor old `/en` impressions against canonical bare-English URLs.
4. Check Bing Webmaster Tools IndexNow history.
5. Review Cloudflare origin errors, bot traffic, cache ratio and crawl latency.
6. Use GSC/CrUX field data for LCP, INP and CLS before claiming performance gains.
7. Confirm the deployed commit/build identity because current live `/school` output does not match this checkout.

## Security note

This is an AI-assisted first-pass security and architecture review, not a substitute for an independent professional penetration test. The two critical exploit chains are code-verified and should be treated as urgent even though no exploitation in production was tested or claimed.
