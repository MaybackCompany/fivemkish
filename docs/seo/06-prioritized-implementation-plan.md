# Prioritized implementation plan

This plan was written after repository discovery, route/content inventory, unchanged build, local production crawl, browser inspection, production spot checks, similarity analysis, and performance capture. Application-code edits begin only after this document.

## Critical

No critical issue was confirmed. The public sitemap is reachable, its unique destinations return 200, canonicals and hreflang are coherent, and private application pages are not present in XML.

## High-priority safe changes

| Order | Affected URLs | Root cause | Fix | SEO/user consequence | Risk | Validation |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `/[locale]/services`, `/[locale]/services/digital` | Public routes manually render member `Navbar` outside the marketing layout | Render the public `LandingNav` and `SiteFooter` once; keep ticket routes on the member shell | Restores clear public hierarchy and removes misleading app destinations | Medium: visual/client boundary | Build, browser desktop/mobile DOM, one nav/footer, no member labels |
| 2 | sign-up, checkout result subtree, classroom preview | Nested routes inherit indexable root metadata | Add explicit `NOINDEX_ROBOTS`; use a subtree layout where it cannot affect commercial routes | Prevents utility/auth pages from competing in search | Low | Fetch all routes as crawler; confirm noindex and absence from XML |
| 3 | Blog archive and sitemap | DB/static collision filtering exists for Opinly but not DB records | Apply static-first ownership to DB sitemap entries and archive records | One URL/card per article and deterministic source ownership | Low | XML uniqueness test, card-count/browser check |
| 4 | 13 course previews | Published/indexable DB pages are not emitted or linked from an indexable discovery surface | Add only published, indexable, non-hidden course records to sitemap; add a crawlable public courses section/link if the existing public education hub supports it | Makes intentional previews discoverable without exposing lesson content | Medium: DB/build dependency | Build with DB, sitemap/status/canonical tests, inspect preview content |
| 5 | Public footer links | Shared footer uses unprefixed internal paths | Prefix internal links with the active locale; do not alter technical/external URLs | Removes internal redirect hops and improves canonical graph inlinks | Low | Crawl before/after graph and redirect-link test |

## Medium-priority safe changes

| Order | Affected URLs | Root cause | Fix | Risk | Validation |
| ---: | --- | --- | --- | --- | --- |
| 6 | Global public schema | `buildWebSite` always emits a retired/nonfunctional SearchAction; site-navigation schema is framed as a sitelink control | Remove `potentialAction`; retain accurate WebSite/Organization data; remove unsupported sitelink claims/markup if it does not describe unique visible content | Low | Unit tests, JSON parse, node-count audit, Google documentation review |
| 7 | Two school lessons | MDX example lines beginning with `#` are parsed as headings | Escape literal hashes inside ExpectedOutput examples | Low | Build/crawl exactly one H1 on both URLs |
| 8 | Public header hierarchy | Core commercial destinations use inconsistent prominence/labels | Promote Services, Pricing, Hire a Developer, Custom Scripts, Guides, and Free Tools across desktop/mobile; move Affiliates to secondary navigation | Medium: conversion/navigation UX | Crawlable anchors, responsive browser check, all targets 200, no duplicate labels to same destination |
| 9 | Internal contextual graph | Orphan candidates and broad footer-only discovery | Add restrained, intent-matched links between education hubs, tools, Services, hire/custom pages, and relevant articles; do not mass-inject exact-match anchors | Medium: editorial judgment | Link graph, depth, redirected links, manual relevance review |

## Low-priority and limited changes

- Add a reusable `pnpm seo:audit` command that checks XML uniqueness/status/indexability, canonicals, titles/descriptions/H1, hreflang, JSON-LD, auth route robots, public/member shell separation, legacy links, and internal redirect targets. Build remains a separate required final gate so the audit command stays fast and reproducible against `next start`.
- If an origin-controlled `www` redirect branch can be proven safe, target `/en` directly. Do not change Cloudflare HTTP rules from repository code.
- Incorporate unique txAdmin detail only when it is verified against current Cfx.re documentation and improves the surviving guide. Preserve the existing redirect and do not republish the legacy page.
- Review important non-decorative images with empty alt text. Do not auto-fill decorative images.

## Risky changes intentionally deferred

- No homepage canonical migration, locale removal, broad URL rewrite, pricing change, checkout/subscription change, or large content deletion.
- No automatic merge of store tiers, article/pillar pairs, or framework comparison pages based only on similarity.
- No claims about rankings, search volumes, backlink authority, Google sitelinks, or field Core Web Vitals.
- No schema review/rating markup and no new thin keyword landing pages.

## Final validation gates

1. TypeScript and focused unit tests.
2. Reusable SEO audit against the rebuilt local production server.
3. Full production build.
4. Full local sitemap crawl and before/after link graph.
5. Responsive browser verification with one browser/context at a time.
6. Sitemap XML, redirects, canonical targets, hreflang reciprocity, and JSON-LD parsing.
7. Full tests and lint, with pre-existing unrelated failures separated from regressions.
8. Performance remeasurement using the exact baseline method and explicit limitations.

