# Route inventory

The complete field-level inventory is available as:

- `artifacts/seo-route-inventory.json`
- `artifacts/seo-route-inventory.csv`
- `artifacts/content-source-inventory.json`

## Scope and totals

The inventory contains 500 entries:

| Route class | Count | Treatment |
| --- | ---: | --- |
| Concrete sitemap URLs | 215 | Fetched from the unchanged local production build and fully inspected |
| Concrete static pages outside the sitemap | 64 | Fetched with a crawler user-agent where safe |
| Concrete DB course previews outside the sitemap | 13 | Fetched and joined to Course records |
| Dynamic page patterns | 27 | Source and policy inventoried; concrete records covered separately where available |
| API route patterns | 181 | Source/purpose inventoried; stateful endpoints were not invoked |

All 215 baseline sitemap entries returned 200, had a canonical, a description, valid parseable JSON-LD, and an indexable directive. The XML contained one duplicate concrete URL, so there were 214 unique indexable destinations in that set. Thirteen additional course previews returned 200 with self-canonicals and index/follow behavior but were absent from the sitemap and indexable link graph.

## Indexation classification

| State | Baseline finding |
| --- | --- |
| Indexable and strategically important | 214 unique sitemap destinations |
| Indexable but needs improvement | Quiz plus 13 course previews; the quiz has very little non-interactive initial copy, while courses lack discovery |
| Indexable but should be consolidated | One duplicated blog URL caused by a static/DB slug collision; legacy txAdmin, QBCore, and anticheat sources already redirect |
| Noindex but crawlable | Existing auth, recovery, checkout, member catalog, and ticket utility pages where directives are present |
| Private and inaccessible to crawlers | Account, admin, dashboard, community, application records, and stateful/API routes |
| Redirect | Root/locale normalization and legacy page/blog sources |
| 404 or 410 | Crawler-facing private/missing routes intentionally returned 404 in several cases |
| Unclear and requiring human review | Utility routes missing explicit robots policy at baseline, plus dynamic patterns without a safe concrete parameter |

## Important route families

| Family | Source | Public/search posture |
| --- | --- | --- |
| Homepage and core commercial pages | App Router page files + static registry | Public and indexable; real translations selectively enabled |
| Blog | Static registry, DB, Opinly | Public/indexable unless `noindex` or a legacy redirect owns the slug |
| Learn and school | Code registry + MDX | Public pillars and free lessons indexable; membership application surfaces noindex/private |
| Course previews | DB `Course` + `/classroom/[slug]` | Public indexable preview by implementation, but absent from sitemap at baseline |
| Store | DB `Product` + `/store/[slug]` | Active public PDPs indexable; closely related tiers remain distinct transactional variants |
| Compatibility/resources | Code registries | Public/indexable hubs and detail pages |
| Auth and recovery | Catch-all auth pages | Public utility, must be noindex |
| Checkout/status | `/checkout/**` | Transactional utility, must be noindex |
| Account/admin/dashboard/community/calendar | Route layouts + proxy | Authenticated/private, excluded from public discovery |
| Services | Public catalog plus private ticket application | Catalog pages indexable; tickets noindex/private shell |
| API/callback/webhook | Route handlers | Non-HTML and excluded; not crawled as pages |

## Baseline exceptions requiring implementation

- `/en/sign-up` inherited default indexability instead of explicit `noindex`.
- `/en/checkout/return`, `/en/checkout/success`, and `/en/checkout/upsell` inherited the site default metadata and lacked robots directives.
- `/en/classroom/preview` lacked a noindex policy.
- Thirteen `/en/classroom/[slug]` records were indexable and self-canonical but had no sitemap membership or crawlable indexable hub path.
- `/en/services` and `/en/services/digital` were indexable public pages rendered with the member navigation.
- The sitemap listed `/en/blog/how-to-advertise-fivem-server` twice because a static and DB record shared the slug.

## Limitations

State-changing APIs were never exercised. Authenticated pages were assessed through source, crawler behavior, metadata, and unauthenticated responses without exposing member or user data. Dynamic patterns with no known safe record remain explicitly marked for human review instead of being guessed.

