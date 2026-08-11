# Implementation summary

## Technical SEO

- Added explicit noindex policy to sign-up, the checkout subtree, classroom preview, unpublished/hidden/nonindexable/archived courses, and empty library state.
- Added eligible course previews to the sitemap and linked them from the school hub.
- Applied static-first ownership to blog archive/sitemap records and excluded legacy redirect slugs.
- Removed the nonfunctional SearchAction and unsupported site-navigation entity construction.
- Consolidated publisher/provider references onto the canonical Organization `@id` and retained one site-level definition.
- Corrected course JSON-LD URLs and the distinct `/learn-fivem` canonical.
- Corrected the application-controlled branded-root redirect to land directly on `/en`.

## Information architecture and UX

- Replaced the member application shell on public Services and Services Digital with the public header/footer shell.
- Promoted the six primary public destinations consistently in desktop and mobile navigation.
- Localized footer, CTA, resource, compatibility, product-variant, legal/support, application, and Markdown links so canonical destinations are reached without locale redirects.
- Preserved authenticated ticket pages and hybrid classroom/school behavior.

## Content hygiene

- Escaped console-output hashes that were parsed as extra H1s in two MDX lessons.
- Rewrote legacy blog links to their surviving canonical slugs.
- Kept overlapping pillars, comparisons, and store variants separate where their intent or purchasable scope is distinct.
- Did not fabricate testimonials, rankings, search volume, backlink authority, traffic, or Core Web Vitals.

## Reusable tooling

- `pnpm seo:audit -- <base-url>`: strict first-hop, metadata, canonical, hreflang, structured-data, shell, redirect, and internal-link gate.
- `pnpm seo:crawl -- <base-url> <label>`: JSON/CSV crawl and internal-link graph export.
- `pnpm seo:perf -- <base-url> <label>`: controlled one-browser mobile comparison artifact.
- `pnpm seo:browser -- <base-url>`: hydrated responsive shell, navigation, archive-card, and H1 checks.

## Scope boundaries

No homepage canonical migration, locale removal, price/payment/subscription mutation, broad content deletion, Cloudflare rule change, invented schema rating, or production deployment was performed. The repository was already heavily modified; unrelated user changes were preserved.

