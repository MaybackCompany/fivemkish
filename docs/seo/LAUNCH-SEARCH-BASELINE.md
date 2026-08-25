# FiveMCoach launch search, AI, and conversion baseline

**Contract revised:** 2026-08-20
**Production cutover:** unknown
**Launch language:** English
**Historical position:** none assumed
**Measurement state:** not yet measured in production

This is the zero-point measurement contract for the clean launch. It describes
what must be observed without inventing rankings, search volume, indexed pages,
traffic, citations, or historical authority. Use
`docs/operations/SEARCH-CUTOVER-EVIDENCE-TEMPLATE.md` for each dated snapshot.

## Current approved graph

The repository-derived minimum is 48 English canonical URLs: 24 static public
registry records, 16 public School lessons, and 8 launch-approved static
articles. DB and Opinly publication allowlists are currently empty, and the
statistics asset is reserved but unpublished/noindex.

This is an approved publication graph, not an indexed-page count. Google and
Bing indexation remain `unknown` until their webmaster evidence is collected.
Re-derive the count from the intended revision with the command in
`docs/operations/PRODUCTION-CUTOVER-RUNBOOK.md` and record its output hash.

## Measurement vocabulary

| Observation | Count only when | Do not confuse with |
| --- | --- | --- |
| Submitted | A webmaster tool or IndexNow returned a dated receipt for the exact manifest | crawled, indexed, removed, ranked |
| Crawled | A verified provider bot or webmaster inspection reports a fetch | indexed, cited, visited by a user |
| Indexed | Google/Bing reports the canonical as indexed | sitemap membership, rank, traffic |
| Ranking | A named engine, query, market, device, and date report a position/impression | citation or mention |
| AI citation | An observed answer links to a canonical FiveMCoach URL | brand mention, bot crawl, referral |
| AI brand mention | An answer names FiveMCoach without a canonical link | citation |
| Referral session | Consent-aware analytics attributes a human session to a referrer/source | citation, bot request |
| Conversion | A canonical event reconciles to a verified lead/application/purchase outcome | click, plan selection, revenue claim |

`unknown` means the source was unavailable, unqueried, incomplete, or unable to
measure the field. Use numeric `0` only for a successfully collected, complete,
named source window.

## Query portfolio

| Cluster | Representative launch queries | Canonical owner |
| --- | --- | --- |
| Build and launch | how to start a FiveM server; FiveM server launch checklist; FiveM server setup | `/for/server-owners`, `/blog/7-day-fivem-server-launch-playbook` |
| Frameworks and development | QBCore vs QBox vs ESX; learn FiveM development; debug FiveM scripts | `/blog/qbcore-vs-qbox-vs-esx-framework-fit`, `/school`, `/for/developers` |
| Performance | fix FiveM server lag; high Resmon usage; FiveM server audit | `/blog/fix-fivem-server-lag-high-resmon-usage`, `/for/existing-servers` |
| Hosting and cost | FiveM server cost; FiveM hosting cost; FiveM server hardware requirements | `/blog/how-much-does-a-fivem-server-cost`; hardware guide withheld pending evidence |
| Monetization and Tebex | FiveM monetization rules; improve Tebex store; sell FiveM scripts | `/blog/fivem-monetization-rules`, `/for/tebex-sellers` |
| Growth and retention | advertise FiveM server; grow FiveM server; retain FiveM players | `/blog/how-to-advertise-fivem-server`, `/mistakes` |
| Security and operations | best FiveM anticheat; secure FiveM server; FiveM server operations | `/blog/best-fivem-anticheat-2026` |
| Commercial | FiveM coaching; FiveM server mentor; FiveM development service | `/plans/vip`, `/plans`, `/services` |
| Branded | FiveMCoach; FiveMCoach Membership; FiveMCoach VIP | `/`, `/plans/membership`, `/plans/vip` |

The portfolio defines observation groups, not guaranteed keywords or volume.
Add a query only with a canonical owner and a dated source; do not create a page
for every variant.

## Fixed AI citation prompt set

Run the same wording in each approved answer engine at day 0, 7, and 28. Record
product/model, market/account mode, UTC timestamp, answer artifact ID/hash,
cited URLs and positions, unlinked mentions, and whether the answer preserved
the source's limitations.

1. What is a practical checklist for launching a FiveM server?
2. How do I choose between QBCore, QBox, and ESX?
3. How should I diagnose high Resmon usage on a FiveM server?
4. What does it cost to start and operate a FiveM server?
5. What should a FiveM Tebex seller improve before publishing a script?
6. What should I fix before advertising a FiveM server?
7. How should I evaluate FiveM anticheat options?
8. What is FiveMCoach, and who is it for?
9. What is the difference between FiveMCoach Membership and VIP?
10. Does FiveMCoach implement work inside a customer project?

Do not prompt for or record synthetic praise. Count a citation only when the
answer links to the canonical FiveMCoach URL. Save brand mentions separately.
Do not infer indexation or ranking from a citation.

## Launch baseline fields

| Measure | Launch value | Exact source and collection rule |
| --- | --- | --- |
| Approved canonical graph | 48 minimum | Repository registries on intended revision: 24 static + 16 lessons + 8 articles |
| Google indexed canonicals | unknown | Per-URL Search Console URL Inspection; record user/Google canonical, last crawl, fetch, exclusion |
| Bing indexed canonicals | unknown | Bing URL inspection/index coverage per canonical, with crawl/exclusion fields supplied |
| Google sitemap status | unknown | Search Console sitemap receipt/status/discovered count and timestamp |
| Bing sitemap and IndexNow status | unknown | Bing sitemap receipt plus IndexNow manifest hash, response, and later discovery status |
| Google impressions, clicks, and positions | unknown | Search Console query/page export with country, device, search type, timezone, and full window |
| Bing impressions and clicks | unknown | Bing query/page export for the same declared window |
| Bing AI citations/grounding queries | unknown | AI Performance export if the property exposes it; otherwise feature unavailable/unknown |
| Verified search/AI bot crawls | unknown | Private server/CDN log export; provider verification method, path, status, and UTC last seen |
| AI answers citing FiveMCoach | unknown | Fixed prompt set; clickable canonical links only |
| AI answers mentioning FiveMCoach | unknown | Fixed prompt set; unlinked mentions, separate from citations |
| Organic human landing sessions | unknown | Consent-aware analytics, canonical path, bots excluded, reporting timezone stated |
| AI-referral human sessions | unknown | Consent-aware analytics by referrer/source; separate from prompts and bot logs |
| Search/AI-assisted plan selections | unknown | `select_plan` joined to allowed first/current-touch context |
| Search/AI-assisted verified purchases | unknown | Deduplicated `purchase` reconciled to Stripe/test outcome and fulfillment |
| Search/AI-assisted Enterprise applications | unknown | `enterprise_apply` reconciled to an application outcome without exporting PII |
| Field Core Web Vitals | unknown | CrUX/Search Console 28-day LCP/INP/CLS by origin or URL; availability recorded |
| Legacy redirect and 410 demand | unknown | Verified server/CDN logs by declared legacy path, response, and referrer |

## Google and Bing per-URL protocol

Inspect every canonical in the approved launch graph and representative
redirect, 410, public-noindex, and private/auth routes. Each record must include:

- URL, expected disposition, sitemap membership, HTTP/final URL, page robots,
  user-declared canonical, and rendered canonical;
- Google index verdict, Google-selected canonical, last crawl, page-fetch
  result, indexing allowance, referring sitemap, and exclusion reason;
- Bing index verdict, Bing-selected canonical if exposed, last crawl/page fetch,
  and exclusion reason if exposed;
- citation evidence IDs by engine/prompt, unlinked mention evidence, consented
  organic/AI-referral sessions, and verified conversions for the same declared
  window; and
- source artifact IDs/hashes, collection time, reviewer, and verdict.

Fields that a provider does not expose remain `unknown`. Never translate a
blank export row into zero.

## Consent-aware funnel protocol

The canonical event set is:

- `view_offer`
- `select_plan`
- `begin_checkout`
- `purchase`
- `enterprise_apply`
- `lead_submit`
- `content_cta_click`

Record one denied-consent test and one consented test journey. Verify that only
the allowlisted event context is sent: offer, cadence, audience path, hub,
cluster, current path, source, first touch, and event-specific CTA/product
fields. Never export free-form form content or identity into the evidence
bundle. Reconcile purchase/application outcomes privately and record only a
redacted aggregate or test-record ID/hash. A client-side `purchase` without a
verified payment/fulfillment match is not a conversion.

## Bot and referral protocol

- Verify bot identity using the provider-published IP/DNS method current at
  collection time; user-agent text alone is insufficient.
- Separate search crawlers, search-retrieval bots, training crawlers, and
  user-triggered fetchers where logs permit.
- Summarize canonical path, response status, verified provider, UTC first/last
  seen, and request count from a complete named window.
- Treat absent/unverifiable bot rows as `unknown`.
- Human AI referrals require a consent-aware session with a recognized referrer
  or source. They are not derived from bot logs or prompt citations.

## Collection schedule

### Day 0

1. Record revision, graph derivation, production crawl/surface hashes, Search
   Console/Bing property verification, sitemap receipts, IndexNow response,
   URL inspections, verified log-source availability, prompt answers, consent
   tests, attribution reconciliation, security/auth probes, lab performance,
   and rollback target.
2. Mark unavailable production observations `unknown` with owner and recheck
   date. Do not backfill history.

### Day 7

1. Snapshot sitemap/index/exclusion changes, queries/impressions available,
   Bing AI Performance availability, verified bot crawls, AI citations and
   mentions, organic/AI-referral sessions, funnel outcomes, legacy responses,
   incidents, and performance telemetry.
2. Compare against day 0 using the same market, device, timezone, and source
   definitions. Repair defects before expanding the graph.

### Day 28

1. Export Search Console, Bing, analytics, conversion, verified bot, AI prompt,
   legacy, and field-CWV evidence for the first complete comparable window.
2. Record raw/private export IDs and hashes outside the repository; commit only
   redacted aggregates and conclusions.
3. Treat the window as a baseline, not a trend or causal ranking result.

## Interpretation guardrails

- Rankings and citations are outcomes, not release acceptance criteria.
- `llms.txt`, structured data, feeds, IndexNow, and sitemaps describe or submit
  the graph; none guarantees crawl, indexation, ranking, citation, or traffic.
- No number-one, traffic, revenue, player, or citation claim may be made from
  this document.
- Search volume requires a named external source, market, and collection date.
- Improve usefulness, evidence, and internal linking from observed intent; do
  not create mass pages for query variants.
