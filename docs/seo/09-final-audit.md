# Final SEO and performance audit

Final bundle: source build in `.next`, served with `NEXT_DIST_DIR=.next` on 2026-07-23. This avoids the repository's automatic selection of an older `.next-build<N>` deployment bundle.

## Outcome

| Gate | Result |
| --- | --- |
| Production build | Pass; 2,961 static pages generated |
| TypeScript | Pass |
| Reusable SEO audit | Pass; 249 checks across 223 sitemap URLs |
| Full sitemap/llms/redirect check | Pass; 293 URLs checked |
| Hydrated responsive browser check | Pass |
| Focused JSON-LD/storefront tests | Pass; 30/30 |
| Full test suite | Existing failure retained; 355/356 pass |
| Full lint | Existing baseline retained; 11 errors, 222 warnings |
| Focused lint on changed application files | Pass |

The only full-suite test failure is unchanged from baseline: the abandoned-cart endpoint returns 200 for an invalid `tierSlug`, while the test expects 400. The full lint counts are also exactly the baseline counts; no claim is made that the repository is globally lint-clean.

## Crawl comparison

| Measure | Before | After |
| --- | ---: | ---: |
| Sitemap rows | 215 | 223 |
| Unique destinations | 214 | 223 |
| Non-200 first hops | 0 | 0 |
| Canonical mismatches | 1 | 0 |
| H1-count failures | 2 | 0 |
| Conservative graph orphans | 37 | 0 |
| Average direct inlinks | 9.83 | 30.55 |
| Average crawl depth | 2.73 | 2.42 |
| Maximum crawl depth | 5 | 4 |
| Sitemap pages emitting SearchAction | 196 | 0 |
| Empty/missing alt occurrences | 1,641 | 1,636 |

Thirteen published, visible, indexable course previews were added. The empty library and three funnel-only service PDPs (`implementation-sprint`, `quarterly-strategy-review`, `script-review`) were removed from XML and noindexed. All 223 final sitemap URLs return 200 on the first hop, self-canonicalize, are indexable, contain a title/description and exactly one H1, and parse their JSON-LD.

Empty alt values remain an editorial/accessibility review queue. Many are deliberate decorative images, so the audit did not bulk-fill them.

## Structured-data result

- WebSite and the main/parent Organization entities are each defined once and referenced by stable `@id` values.
- The nonfunctional SearchAction and site-navigation entity construction are absent.
- Blog/article/course/provider references no longer redeclare the canonical publisher entity.
- Course URLs and product/article canonical entity URLs use their final locale-prefixed destinations.
- No JSON-LD parse error occurred in the final sitemap crawl.

Google's own [sitelinks documentation](https://developers.google.com/search/docs/appearance/sitelinks) describes sitelinks as automated and recommends logical structure, informative titles/headings, and relevant internal anchors. The implementation improves those real signals rather than promising control through unsupported markup. Google [retired the sitelinks search box](https://developers.google.com/search/blog/2024/10/sitelinks-search-box?hl=en), so its nonfunctional SearchAction was not retained.

## Controlled mobile performance

Method: one headless Chromium browser, one shared mobile context (390x844 at 2x), a fresh page per route, unthrottled loopback, external requests blocked, and measurement at `load` plus 1,250 ms. These are lab comparison samples, not field Core Web Vitals, Lighthouse scores, or ranking evidence. INP is unavailable without real-user interaction.

| Page | LCP before/after ms | CLS before/after | Transfer before/after KB | JS before/after KB | DOM before/after | Long-task before/after ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | 1,392 / 1,324 | 0.001 / 0.001 | 1,003 / 1,004 | 424 / 425 | 4,223 / 4,227 | 434 / 339 |
| Pricing | 1,428 / 1,384 | 0.001 / 0.001 | 621 / 621 | 374 / 375 | 1,356 / 1,360 | 205 / 208 |
| Services | 292 / 372 | 0 / 0.001 | 571 / 634 | 320 / 339 | 1,330 / 1,536 | 140 / 169 |
| Hire developer | 304 / 272 | 0 / 0 | 543 / 542 | 308 / 309 | 478 / 481 | 177 / 135 |
| Custom scripts | 292 / 316 | 0 / 0 | 532 / 531 | 294 / 295 | 538 / 542 | 113 / 124 |
| Blog archive | 440 / 400 | 0.001 / 0.001 | 756 / 754 | 303 / 304 | 1,774 / 1,698 | 185 / 228 |
| txAdmin article | 416 / 352 | 0.001 / 0 | 819 / 818 | 309 / 310 | 621 / 624 | 140 / 120 |
| Tools hub | 300 / 328 | 0 / 0 | 538 / 538 | 300 / 301 | 542 / 546 | 123 / 102 |
| Server Checkup | 384 / 296 | 0 / 0 | 541 / 540 | 316 / 317 | 369 / 374 | 112 / 95 |
| Course preview | 612 / 304 | 0 / 0 | 1,829 / 1,173 | 336 / 337 | 252 / 251 | 135 / 195 |

Services intentionally gains the public navigation/footer and variant-detail links: about 63 KB transfer, 19 KB JavaScript, and 206 DOM nodes in this sample. Its local LCP remains 372 ms, but this trade-off should be reviewed with production p75 data. The course sample transferred about 656 KB less, but build provenance and lab variability mean this cannot be attributed to a single code change. Most other changes are small enough to treat as run-to-run variation.

## Remaining limitations

- No Search Console, analytics, backlink, revenue-attribution, or field performance export was available.
- No claim is made about rankings, traffic lift, keyword volume, conversions, or current backlink authority.
- School/classroom is an intentional hybrid public-preview/member experience. Anonymous and authenticated UX should be product-reviewed before changing that shared shell.
- Edge redirects, Search Console submission, production deployment, and third-party profile changes require human access.

## Artifacts

- `artifacts/seo-route-inventory.json` and `.csv`
- `artifacts/seo-crawl-before.json` / `.csv`
- `artifacts/seo-crawl-after.json` / `.csv`
- `artifacts/internal-links-before.json`
- `artifacts/internal-links-after.json`
- `artifacts/content-similarity-before.json`
- `artifacts/content-source-inventory.json`
- `artifacts/performance-before.json`
- `artifacts/performance-after.json`

