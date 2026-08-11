import type { MetadataRoute } from "next";
import { POSTS } from "@/content/blog/posts";
import { allCompatibilityUrls } from "@/content/compatibility/registry";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES, localePathPrefix, type Locale } from "@/i18n/config";
import { publishedArticleSlugs } from "@/lib/blog-public";
import { db } from "@/lib/db";
import { PILLARS } from "@/content/learn/registry";
import { FREE_LESSON_SLUGS } from "@/lib/curriculum";
import { getAllResources } from "@/app/[locale]/(marketing)/resources/[slug]/content";
// Canonical static-page list. The dynamic entries (blog/learn/school/compat/
// store/resource) are still computed below; only the static list is shared.
import { liveLocalesForPath, STATIC_SITEMAP_PAGES } from "@/lib/public-routes";
// Shared with src/proxy.ts: every slug in these maps 301s, so it must never be
// emitted as a sitemap URL (a republished legacy DB row would otherwise ship
// a redirecting entry). LEGACY_PAGE_PATHS contributes its "/blog/<slug>" keys.
import { LEGACY_BLOG_SLUGS, LEGACY_PAGE_PATHS } from "@/lib/legacy-redirects";
// Opinly-published blog routes (third blog source). Empty when OPINLY_API_KEY
// is unset, so the sitemap is unchanged until the integration goes live.
import { fetchOpinlyRoutes } from "@/lib/opinly";
import { storefrontMeta } from "@/lib/service-catalog";
import { XRAY_SLUG } from "@/lib/xray-slots";

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

type SitemapEntry = MetadataRoute.Sitemap[number];

const STATIC_PAGES: {
  path: string;
  changeFrequency: SitemapEntry["changeFrequency"];
  priority: number;
}[] = STATIC_SITEMAP_PAGES.map((p) => ({ ...p }));

function pageUrl(locale: Locale, path: string) {
  // localePrefix "as-needed" (2026-08-10): en is unprefixed; the en homepage
  // ("" path) must emit the bare origin with a trailing slash, matching
  // seo-meta.ts localeUrl exactly — sitemap and canonicals must never drift.
  const url = `${BASE_URL}${localePathPrefix(locale)}${path}`;
  return url === BASE_URL ? `${BASE_URL}/` : url;
}

function languageAlternates(path: string) {
  // Default: only en + x-default, matching the page canonical policy
  // (pageAlternates in seo-meta.ts). Paths registered in LOCALIZED_PATHS
  // (real translations) advertise their live locales too — the reciprocal
  // set must match what the pages themselves emit.
  const enUrl = pageUrl(DEFAULT_LOCALE, path);
  const languages: Record<string, string> = {
    [LOCALE_META[DEFAULT_LOCALE].intlLocale]: enUrl,
  };
  for (const l of liveLocalesForPath(path)) {
    if ((LOCALES as readonly string[]).includes(l)) {
      languages[LOCALE_META[l as Locale].intlLocale] = pageUrl(l as Locale, path);
    }
  }
  languages["x-default"] = enUrl;
  return languages;
}

function localizedEntries({
  path,
  changeFrequency,
  priority,
  lastModified,
}: {
  path: string;
  changeFrequency: SitemapEntry["changeFrequency"];
  priority: number;
  lastModified?: Date;
}): MetadataRoute.Sitemap {
  // One en entry per path; locale prefixes canonicalize to en so they must not
  // be listed — EXCEPT locales registered in LOCALIZED_PATHS (real translations),
  // which get their own entry with the same reciprocal alternates set.
  //
  // lastModified is emitted ONLY when a real date exists (blog/store/db rows).
  // The old `= NOW` default stamped every static page "modified today" on each
  // regeneration, which teaches Google to distrust the real dates too.
  const languages = languageAlternates(path);
  const locales: Locale[] = [
    DEFAULT_LOCALE,
    ...liveLocalesForPath(path).filter((l): l is Locale =>
      (LOCALES as readonly string[]).includes(l),
    ),
  ];
  return locales.map((locale) => ({
    url: pageUrl(locale, path),
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
    alternates: { languages },
  }));
}

function pathFromAbsolute(url: string) {
  return new URL(url).pathname;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // /library left STATIC_SITEMAP_PAGES entirely (2026-07-23, orphan empty
  // page, noindexed via pageRobots) — no conditional emission needed anymore.
  const staticEntries = STATIC_PAGES.flatMap(localizedEntries);

  const blogEntries = POSTS.flatMap((post) =>
    localizedEntries({
      path: `/blog/${post.slug}`,
      lastModified: post.updatedAt ? new Date(post.updatedAt) : new Date(post.publishedAt),
      changeFrequency: "monthly",
      priority: 0.78,
    }),
  );

  const compatibilityEntries = allCompatibilityUrls(BASE_URL).flatMap(
    ({ url, priority }) =>
      localizedEntries({
        path: pathFromAbsolute(url),
        changeFrequency: "monthly",
        priority,
      }),
  );

  // Admin-authored articles (DB). noindex articles are excluded by query shape
  // below; errors degrade to an empty list so the sitemap never 500s.
  const dbArticles = await publishedArticleSlugs().catch(() => []);
  // Static content owns a slug when the code registry and DB collide. The same
  // ownership rule is applied by the blog archive and article resolver.
  const staticSlugs = new Set(POSTS.map((p) => p.slug));
  const learnEntries = PILLARS.flatMap((p) =>
    localizedEntries({
      path: `/learn/${p.slug}`,
      changeFrequency: "monthly",
      priority: 0.85,
    }),
  );

  // Free school lessons (first module of each track) render in full to crawlers,
  // so they are indexable. Paid lessons stay crawlable (first-section preview)
  // but are reached via the track pages rather than pushed in the sitemap.
  const freeLessonEntries = [...FREE_LESSON_SLUGS].flatMap((slug) =>
    localizedEntries({
      path: `/school/lessons/${slug}`,
      changeFrequency: "monthly",
      priority: 0.7,
    }),
  );

  // Every LEGACY_BLOG_SLUGS key 301s in the proxy — a DB row published under
  // any of those slugs must stay out of the sitemap so a redirecting URL never
  // competes for its query (previously only fivem-cfx-monetization-rules was
  // excluded; the other legacy slugs were unguarded). LEGACY_PAGE_PATHS also
  // holds "/blog/<slug>" keys that 301 (e.g. how-to-make-a-fivem-script); a
  // republished DB/Opinly row under one of those must stay excluded too.
  const legacyDbSlugs = new Set([
    ...Object.keys(LEGACY_BLOG_SLUGS),
    ...Object.keys(LEGACY_PAGE_PATHS)
      .filter((path) => path.startsWith("/blog/"))
      .map((path) => path.slice("/blog/".length)),
  ]);
  const dbEntries = dbArticles
    .filter((a) => !a.noindex)
    .filter((a) => !legacyDbSlugs.has(a.slug))
    .filter((a) => !staticSlugs.has(a.slug))
    .flatMap((a) =>
      localizedEntries({
        path: `/blog/${a.slug}`,
        lastModified: a.updatedAt,
        changeFrequency: "monthly",
        priority: 0.78,
      }),
    );

  // Opinly routes (/v1/content/routes): posts + category/author listings with
  // real lastModified stamps. Post slugs already owned by the static registry
  // or the DB (static-first collision rule) are skipped so one URL never ships
  // twice; legacy 301 slugs stay excluded like the DB entries above. `home`
  // (= /blog, already emitted) and `tag` (no tag pages built) are ignored.
  const opinlyRoutes = await fetchOpinlyRoutes();
  const dbSlugs = new Set(dbArticles.map((a) => a.slug));
  const opinlyEntries = opinlyRoutes.flatMap((r) => {
    if (r.type === "post") {
      if (staticSlugs.has(r.slug) || dbSlugs.has(r.slug) || legacyDbSlugs.has(r.slug)) {
        return [];
      }
      return localizedEntries({
        path: `/blog/${r.slug}`,
        lastModified: new Date(r.lastModified),
        changeFrequency: "monthly",
        priority: 0.78,
      });
    }
    if (r.type === "category") {
      return localizedEntries({
        path: `/blog/category/${r.slug}`,
        lastModified: new Date(r.lastModified),
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    if (r.type === "author") {
      return localizedEntries({
        path: `/blog/authors/${r.slug}`,
        lastModified: new Date(r.lastModified),
        changeFrequency: "monthly",
        priority: 0.5,
      });
    }
    return [];
  });

  // Public, free-plan resource guides (long-form, indexable).
  const resourceEntries = getAllResources().flatMap((r) =>
    localizedEntries({
      path: `/resources/${r.slug}`,
      changeFrequency: "monthly",
      priority: 0.7,
    }),
  );

  // B12: store product detail pages (indexable PDPs). Degrade to [] on error so
  // the sitemap never 500s.
  const products = await db.product
    .findMany({ where: { isActive: true }, select: { slug: true, type: true, updatedAt: true } })
    .catch(() => [] as { slug: string; type: string; updatedAt: Date }[]);
  const storeEntries = products
    // The X-Ray PDP canonicals to /server-xray (2026-08-09 cannibalisation fix:
    // two indexable URLs were competing for one product). A URL that points its
    // canonical elsewhere must not be advertised here, or the sitemap asks
    // Google to index a page the page itself disclaims.
    .filter((product) => product.slug !== XRAY_SLUG)
    .filter((product) => product.type !== "service" || storefrontMeta(product.slug))
    .flatMap((p) =>
      localizedEntries({
        path: `/store/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.66,
      }),
    );

  // Published course pages intentionally render a substantive public preview
  // and self-canonicalize. Emit only records whose page policy is indexable;
  // drafts, hidden/archived courses, and member lesson URLs remain excluded.
  const courses = await db.course
    .findMany({
      where: {
        published: true,
        indexable: true,
        hidden: false,
        archivedAt: null,
      },
      select: { slug: true, updatedAt: true },
    })
    .catch(() => [] as { slug: string; updatedAt: Date }[]);
  const courseEntries = courses.flatMap((course) =>
    localizedEntries({
      path: `/classroom/${course.slug}`,
      lastModified: course.updatedAt,
      changeFrequency: "monthly",
      priority: 0.72,
    }),
  );

  const entries: MetadataRoute.Sitemap = [
    ...staticEntries,
    ...blogEntries,
    ...learnEntries,
    ...freeLessonEntries,
    ...dbEntries,
    ...opinlyEntries,
    ...resourceEntries,
    ...storeEntries,
    ...courseEntries,
    ...compatibilityEntries,
  ];

  // Final uniqueness safeguard: dedupe by url (first entry wins, matching the
  // static-first ownership rule above) so a source collision can never ship a
  // duplicate <loc> regardless of how the per-source filters drift.
  const byUrl = new Map<string, SitemapEntry>();
  for (const entry of entries) {
    if (!byUrl.has(entry.url)) byUrl.set(entry.url, entry);
  }
  return [...byUrl.values()];
}

