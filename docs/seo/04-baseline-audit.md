# Baseline SEO audit

Baseline: unchanged working tree on branch creation, built and served with `next start` on 2026-07-23. The repository's production `resolveDistDir` policy made the first local server select the newest existing `.next-build<N>` directory (`.next-build430`) rather than the freshly written `.next` directory. That deployed-bundle baseline is retained as the before artifact. Every final validation explicitly sets `NEXT_DIST_DIR=.next`, so after artifacts test the source changes in this branch. The unchanged source build itself also passed.

## Executive baseline

- Production build: pass, 2,961 static pages generated.
- TypeScript: pass.
- Unit tests: 355/356 pass; the existing abandoned-cart test expected 400 for an invalid `tierSlug` but received 200.
- Lint: fail with 11 errors and 222 warnings, dominated by vendored/design-bundle files plus four application-rule errors unrelated to this SEO pass.
- Local sitemap crawl: 215 entries, all first-hop 200 and indexable.
- Unique sitemap URLs: 214; one URL appeared twice.
- Missing sitemap title/description/canonical: 0/0/0.
- JSON-LD parse failures: 0.
- H1-count failures: 2 URLs.
- Indexable graph orphan candidates: 37, with several caused by unlocalized footer URLs and excluded dynamic sources.
- Production i18n SEO gate: 22/22 pass.

## Issues by severity

### High

| Issue | Evidence | Consequence | Safe action |
| --- | --- | --- | --- |
| Public Services pages use member navigation | Browser DOM and initial HTML on `/en/services` and `/en/services/digital` expose Dashboard, School, Videos, Tools, Community, and Calendar; no public footer | Confuses users and site hierarchy; exposes irrelevant app destinations from indexable pages | Replace member nav on the two public catalog pages with the public shell; leave tickets in member shell |
| Transaction/auth routes are indexable by inheritance | `/en/sign-up`, three checkout status pages, and `/en/classroom/preview` return 200 without noindex | Thin utility pages can enter the index and compete for brand queries | Add explicit route/subtree metadata and regression checks |
| Indexable courses have no discovery path | 13 published Course records return 200, self-canonical, index/follow; none are in XML and the catalog is noindex,nofollow | Pages are effectively orphaned and the implementation contradicts its stated indexable-preview intent | Add only published/indexable/non-hidden courses to XML and expose crawlable public preview links, or noindex them; current source comments favor discovery |
| Static/DB blog collision duplicates one URL | `/en/blog/how-to-advertise-fivem-server` occurs twice in XML and twice as an archive card | Duplicate discovery and inconsistent source ownership | Apply the existing static-first collision rule to DB sitemap entries and archive cards |
| Public footer links point through locale redirects | `SiteFooter` emits `/privacy`, `/resources`, `/services`, etc. from locale-prefixed pages | Wastes crawl hops and causes false graph orphans for canonical localized URLs | Generate locale-prefixed internal URLs and retain direct technical/external links |

### Medium

| Issue | Evidence | Consequence | Safe action |
| --- | --- | --- | --- |
| Nonfunctional/retired SearchAction | Global WebSite schema points to `/blog?q=...`, but the archive has no query search; Google retired the sitelinks search box in November 2024 | Inaccurate structured data and misleading code comments | Retain accurate WebSite/Organization nodes, remove `potentialAction`, and rely on actual navigation/internal links |
| MDX console examples become H1s | Server-cfg has 4 H1s; txAdmin tour has 5; example lines beginning `#` are parsed as headings | Heading hierarchy and title signals become noisy | Escape the example hashes and test exactly one H1 |
| Commercial destinations are inconsistently prominent | Services is under “More”; Hire Developer and Custom Scripts are absent from the core header while Affiliates is top-level | Weak hierarchy signals for primary conversions | Promote the strongest commercial destinations using consistent labels without changing URLs |
| `www` branded root takes two hops | `www` → apex `/` → `/en`; HTTP apex similarly requires the edge redirect then locale redirect | Small crawl/user latency and weaker redirect hygiene | Make the origin-controlled `www` root target `/en` directly; document Cloudflare HTTP redirect as external configuration if not code-controlled |

### Low/informational

- Raw HTML counted 1,641 images with empty alt values. Many are decorative and intentionally empty; a blanket change would harm accessibility. Review high-value content images manually.
- Store tier pages are highly similar because they share a PDP template, but they represent distinct purchasable quantities/scopes. Do not merge them solely from text similarity.
- The local crawler sees large initial HTML on some pages, especially the homepage. Performance work should target proven payload/hydration costs rather than remove useful content indiscriminately.

## Previously reported concern validation

| Concern | Classification | Evidence and decision |
| --- | --- | --- |
| Branded sitelinks/site hierarchy | Partially confirmed | Core pages are crawlable and shallow, but public labels and shell usage are inconsistent. Google chooses sitelinks; improve actual navigation, not sitelink-specific schema. |
| Public/auth layout separation | Confirmed | Services and Services Digital render `Navbar`/member labels on desktop and mobile. |
| Auth/utility indexation | Confirmed | Most routes are correct; sign-up, checkout result pages, and classroom preview lack noindex. Forgot/reset routes are already noindex. |
| txAdmin cannibalization | Partially confirmed | The old DB article overlaps the surviving static guide, but the old URL already 301s, is absent from XML, and the survivor is stronger. Preserve the redirect; consider incorporating only verified unique operational detail. |
| QBCore legacy route | No longer present | `qbcore-server-setup-guide` 301s directly to `how-to-install-qbcore-server`; the source is absent from XML and the target self-canonicalizes. |
| Anticheat metadata alignment | No longer present | The legacy URL 301s; the survivor's title, H1, description, canonical, OG/Twitter data, and schema headline align on a 2026 selection guide. |
| Pricing semantic duplication | Incorrect | A browser DOM has one accessible clean price; animated glyphs are `aria-hidden`. Raw extraction sees both copies, but assistive semantics are correct and no duplicate responsive price block exists. |
| Blog archive duplicated DOM | Partially confirmed | There is one rendered grid, not duplicate mobile/desktop collections. A real static/DB slug collision duplicates one card and XML URL. |
| Homepage/locale canonical | No change recommended | `/en` is the internally consistent default, with selective real translations and crawler consolidation for non-live locales. Changing the canonical root would be a risky migration with no supporting search/backlink export. |
| Broader cannibalization | Partially confirmed | Exact duplication is limited to the slug collision. High-similarity article/pillar and framework pairs generally have different intents; transactional tier variants should remain distinct. |

## Redirect and canonical evidence

- `/` → `/en` is a permanent 308.
- `/en/about-us` → `/en/about` is a permanent redirect.
- Legacy txAdmin, QBCore, and anticheat sources redirect in one application hop to current survivors.
- All baseline sitemap URLs return 200 and self-canonicalize to production HTTPS URLs.
- No sitemap URL canonicalized to an error or redirect.
- Live translated pages passed reciprocal hreflang checks; untranslated crawler variants consolidate to English.

## Content-overlap decisions

The similarity artifact contains 199 English documents and 153 candidate pairs. The exact duplicate is the repeated advertisement article URL. Notable non-exact pairs include Learn vs Blog inventory content (0.811), QBox explainer vs QBox compatibility (0.783), and several framework/article comparisons. These differ as pillar, editorial, compatibility, or commercial formats. They should be differentiated with intent-specific intros and contextual links, not merged automatically.

## Source limits

No Search Console, Analytics, Ahrefs, or Semrush export with dated query/backlink data was found. Traffic, rankings, backlinks, search volume, and field Core Web Vitals therefore remain unknown. Production response checks were used where safe, but the comprehensive crawl is the reproducible local production build.

