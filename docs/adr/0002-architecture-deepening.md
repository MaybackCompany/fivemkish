# ADR 0002 — Architecture deepening plan (5 candidates)

Status: Accepted (2026-07-03, via /grill-me + founder-playbook orchestration)
Supersedes/relates: ADR 0001 (build-swap deploy — unchanged). Source: architecture review (4 Explore passes, deletion-test).

## Context

Four read-only Explore passes (auth, billing, notifications, content/SEO) surfaced shallow modules and scattered sources of truth. A live currency bug (a crawler saw USD on /for while the schema said EUR) confirmed the price-derivation friction is real, not theoretical. This ADR records the decisions from the grilling session so future reviews do not re-litigate them.

## Decision: five deepenings, money-first / risk-last

Sequence: **01 price -> 02 routes -> 03 email -> 05 schema -> 04 entitlements.** Each is behavior-preserving, tests-first, with a deploy + live-verify between candidates. Nothing regenerates Stripe prices; nothing changes charged amounts.

### 01 — One price-derivation seam  (Strong)
- Scope: FULL engine. `resolvePrice(tier, currency, interval, seats)` owns display price + Stripe Price-ID selection (`getStripePriceId`), seat 30% math, PPP, Enterprise packages. Charged amounts stay in Stripe (retrieved via Price IDs + currency_options); the matrix is a display copy that must mirror Stripe.
- Callers to migrate: PricingPaths, /for/{server-owners,developers}, QuizClient (kill the USD hardcode line ~525), LandingPage JSON-LD, checkout intent Price-ID selection.
- Safety: **golden characterization table FIRST** — enumerate every (tier x interval x currency x seats x enterprise-pkg), snapshot today's displayed amount AND selected Stripe Price ID to a committed fixture; assert `resolvePrice` reproduces it byte-identical before wiring callers.

### 02 — Public-route registry  (Strong)
- Scope: `src/lib/public-routes.ts` (plain data: canonical public paths + private prefixes; Edge-safe, no heavy deps). proxy.ts, sitemap.ts, robots.ts, scripts/gen-llms-txt.mjs all IMPORT it.
- Safety: build guard asserts `sitemap ⊆ public` and `llms ⊆ sitemap`; fails the build on drift.

### 03 — Email template registry + EmailSender seam  (Strong)
- Scope: FULL. Campaigns become data (`{id, subject, category, render}`); one `EmailSender` owns recipient resolution, EmailLog idempotency/dedup, unsubscribe, opt-out, theme + HTML helpers. The 7 email-* campaign files collapse to registry entries.
- Fixes: dunning + reengagement currently SKIP dedup (latent double-send) — the seam makes dedup universal.
- Safety: snapshot each campaign's rendered HTML + recipient + dedup key before/after; assert identical (transactional emails included).

### 05 — Typed JSON-LD builder  (Worth exploring)
- Scope: `src/lib/jsonld.ts` typed builders per @type (Organization/Article/FAQPage/HowTo/Breadcrumb/Product). Unify the two FAQPage paths (faqJsonLd helper vs PageFaq inline) FIRST, then migrate inline pages (LandingPage, learn/[slug], compare) incrementally.
- Safety: emitted JSON-LD must be unchanged per page (validate before/after).

### 04 — One EntitlementResolver  (Worth exploring; highest blast radius, LAST)
- Scope: FULL. One `effectiveLevel = max(paymentFloor, discordRole)` fold both session sources call; one unified course/resource gate (same logic, two table columns); admin unified to one `isAdmin(session, { allowDbFallback })` — the 3 variants become argument sets, not 3 names.
- Intentional differences PRESERVED: the DB-fallback difference between isAdminSession / requireAdmin / requireDirectorAdmin survives as the `allowDbFallback` flag. Do NOT collapse to one behavior (would shift the trust boundary).
- Safety: **golden characterization table** — enumerate (role x break-glass x DB state x fallback flag x user tier states); assert every old call site's decision reproduces byte-identical; only then migrate call sites. No raw-subscription checks exist today (canonical helpers hold) — keep it that way.

## Consequences
- Each candidate ships as its own commit + deploy, rollback-able independently.
- New deep modules: resolvePrice, public-routes, EmailSender + email campaigns registry, jsonld builder, EntitlementResolver. (Code-architecture terms; the marketing CONTEXT.md glossary is intentionally not polluted with them.)
- Two golden-table harnesses (price, entitlements) become permanent regression guards on the two highest-risk surfaces.

