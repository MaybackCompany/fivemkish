# Internal linking report

## Method

The graph uses only first-hop, crawlable anchors found in the initial HTML of sitemap URLs. Client-only navigation, authenticated links, external URLs, fragments, and links that first redirect are excluded from graph edges. This deliberately measures the graph a conservative crawler receives, not every route a user can eventually reach.

Raw evidence:

- `artifacts/internal-links-before.json`
- `artifacts/internal-links-after.json`
- `artifacts/seo-crawl-before.json`
- `artifacts/seo-crawl-after.json`

## Changes implemented

- Locale-prefixed every shared public-footer destination.
- Promoted Services, Pricing, Hire a Developer, Custom Scripts, Learn, and Tools in the main public navigation; Blog and Affiliates remain available under More.
- Added published course-preview links to the public school hub and added only eligible previews to XML.
- Converted locale-less links at the shared seams used by landing CTAs, pricing modules, resources, compatibility pages, legal/support pages, application pages, and sanitized Markdown.
- Removed links through the three legacy blog redirects from related-content and Markdown output.
- Added direct PDP links for every service variant instead of exposing only the currently selected SKU.
- Linked server-owner and developer audience pages from the shared footer.
- Kept contextual links descriptive and restrained; no mass exact-match anchor injection was added.

## Before/after graph

| Measure | Before | After |
| --- | ---: | ---: |
| Sitemap rows | 215 | 223 |
| Unique sitemap destinations | 214 | 223 |
| Candidate orphans | 37 | 0 |
| Average direct inlinks | 9.83 | 30.55 |
| Average crawl depth, reachable URLs | 2.73 | 2.42 |
| Maximum crawl depth | 5 | 4 |

The remaining URLs, if any, are listed explicitly in the after artifact. “Orphan” here means no direct anchor from another sitemap URL in initial HTML; it does not claim the URL has no external links, browser-only discovery, or Search Console history.

## Cluster decisions

- Learn pillars own broad educational intent; blog articles answer narrower editorial questions and link back into the relevant pillar or commercial next step.
- Compatibility framework and pair pages remain distinct because their decision intents differ. Their hub/spoke links now resolve directly to canonical locale URLs.
- Store quantity/scope variants remain separate offers. Each eligible PDP is linked directly from a visible variant-detail row rather than merged based on template similarity.
- Course previews remain separate from paid lessons. Only published, visible, indexable course previews receive XML and school-hub discovery.

## Follow-up rule

Run `pnpm seo:crawl -- <base-url> after` after route, footer, product, course, or content-registry changes. Investigate a new orphan before adding it to XML; either give it a useful contextual discovery path or make its indexation policy explicit.

