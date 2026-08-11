# Repository architecture

Baseline date: 2026-07-23. Branch: `seo/evidence-audit-20260723`.

## Runtime and deployment

FiveMCoach is a Next.js 16.2.4 App Router application on React 19.2.3 and TypeScript. It uses pnpm, Prisma with MariaDB, NextAuth 5 beta, and `next-intl`. The production process is managed by PM2 and the public origin is fronted by Cloudflare. The repository has a Next 16 `src/proxy.ts` request layer rather than the older `middleware.ts` convention.

The audit used the already-installed lockfile state. An unchanged `pnpm build` succeeded and generated 2,961 static pages. The resulting production build was served locally with `next start` on port 3014; no development server or parallel browser fleet was started on the production VPS.

## Routing and layouts

- `src/app/[locale]` is the main locale segment. Configured locales are `en`, `es`, `fr`, `de`, `pt-BR`, `ru`, `nl`, `hu`, and `ar`; English is the default.
- `src/app/[locale]/(marketing)/layout.tsx` is the canonical public shell. It renders `LandingNav`, `SiteFooter`, and `SiteSchema` around public marketing/editorial children.
- Some public commercial routes sit outside the `(marketing)` group and assemble their own shell, notably pricing and Services. That exception is where the confirmed Services/member-navigation defect originated.
- Authenticated application areas have route-specific layouts and the member `Navbar`. The proxy performs a cheap cookie-presence gate; authoritative authorization remains in the application permission layer.
- Static and dynamic pages are implemented as App Router server components unless a route delegates interaction to a `*Client.tsx` component. Important content is generally present in initial HTML.
- Route handlers live under `src/app/api`; 181 API patterns were inventoried but not invoked where doing so could mutate state or require credentials.

## Request, locale, and cache behavior

`src/proxy.ts` is the routing policy boundary. It:

- strips and evaluates locale prefixes;
- applies the shared public-page allowlist;
- separates crawler behavior from user geo/cookie behavior;
- redirects legacy pages and blog slugs;
- collapses non-translated locale variants to English for crawlers;
- avoids cookies on cacheable crawler responses;
- prevents Next.js RSC/Flight responses from being cached as document HTML;
- gates private areas without replacing application-level authorization.

`src/lib/public-routes.ts` is the shared route registry. `PUBLIC_PAGE_PATHS` controls anonymous reachability, `PRIVATE_PATHS` drives crawler exclusions, `STATIC_SITEMAP_PAGES` drives static sitemap membership, and `LOCALIZED_PATHS` records paths with real translations. This is the highest-leverage file for route-policy drift.

The canonical homepage is `/en`. `/` permanently redirects to `/en`; truly translated pages self-canonicalize, while untranslated locale variants consolidate to English. `src/lib/seo-meta.ts` produces canonical URLs, reciprocal hreflang sets, and locale-specific robots overrides. This policy is internally consistent and is the least disruptive correct strategy for the current architecture.

## Content sources

- Static blog posts: `src/content/blog/posts*.tsx`.
- Admin-authored blog posts: Prisma `BlogArticle` records.
- Opinly content: route/content API integration through `src/lib/opinly.ts`.
- Learning pillars: `src/content/learn/registry` and page content modules.
- School lessons: MDX in `src/content/lessons` plus curriculum registries.
- Course previews and membership content: Prisma `Course`, module, and lesson records.
- Store products: Prisma `Product` records.
- Free resource guides and compatibility pages: code registries under `src/content` and route-local content modules.

At baseline the database contained 21 published indexable blog articles, 35 active products (33 public), 13 published/indexable course previews, and no published database Resource records. Counts of private records were recorded only in aggregate in `artifacts/content-source-inventory.json`; no private user or lesson content was exported.

## Metadata, schema, sitemap, and robots

- Root and locale layouts establish default metadata. Indexable pages usually call helpers from `src/lib/seo-meta.ts`.
- `src/app/sitemap.ts` combines the static registry with static blog posts, DB posts, Opinly routes, learn pillars, free lessons, resources, products, and compatibility routes.
- `src/app/robots.ts` emits the shared private-path exclusions and explicitly permits search/retrieval crawlers on public content.
- `src/lib/legacy-redirects.ts` is shared by the proxy and sitemap so known 301 sources stay out of XML.
- JSON-LD builders live in `src/lib/jsonld.ts`; `src/components/seo/SiteSchema.tsx` emits site/organization markup. Baseline syntax was valid, but the global `SearchAction` described a search interface the blog does not implement and Google retired the sitelinks search box feature in 2024.
- `public/llms.txt` and `public/llms-full.txt` are generated from public route data during prebuild.

## Navigation, analytics, media, and search

- `LandingNav` is the public header; `Navbar` is the authenticated/member header.
- `SiteFooter` is shared by the public shell, but baseline links were root-relative without locale prefixes, forcing avoidable redirects from localized pages.
- PostHog and first-party analytics components are present. Cookie/locale/currency behavior is handled in the proxy; audit requests used crawler headers to avoid personalized output.
- Next Image and hosted media are used throughout. The raw crawl counted empty `alt` values, but many are decorative; these require classification rather than a blanket rewrite.
- There is no working public site search at `/blog?q=...`. Blog category filtering exists, so a global schema `SearchAction` was inaccurate.

## Likely SEO defect boundaries

1. Drift between page files and the shared route registry can create sitemap, robots, or auth-policy errors.
2. Public routes outside `(marketing)` can accidentally render the member shell or omit the public footer.
3. Multiple blog sources can collide unless the static-first ownership rule is applied everywhere.
4. Database-backed indexable records can be omitted from generated discovery surfaces.
5. Layout metadata inheritance can leave nested utility routes indexable unless the subtree explicitly opts out.
6. Route-local JSON-LD plus global schema can produce unsupported or duplicated entities.
7. MDX examples can be parsed as headings when lines beginning with `#` are not escaped.

## Evidence

The machine-readable route, content, crawl, link, similarity, and performance evidence is in `artifacts/`. The production i18n SEO gate passed 22/22 checks; the local sitemap crawl returned 200 and self-canonical output for all 215 baseline sitemap entries.

