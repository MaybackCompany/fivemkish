import type { MetadataRoute } from "next";
import { POSTS } from "@/content/blog/posts";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES, localePathPrefix, type Locale } from "@/i18n/config";
import {
  publishedArticleCards,
} from "@/lib/blog-public";
import {
  INDEXABLE_SCHOOL_LESSON_PATHS,
  isIndexableBlogCategoryArchive,
} from "@/lib/content-index-policy";
// Canonical acquisition-page allowlist. Dynamic published blog entries are
// computed below; operational and retired marketing routes are intentionally
// absent from the index graph.
import {
  type CanonicalRouteContext,
  liveLocalesForPath,
  resolveRouteDisposition,
  STATIC_SITEMAP_PAGES,
} from "@/lib/public-routes";
import { isLaunchApprovedContent, launchReadyStaticPosts } from "@/lib/content-launch-policy";
// Opinly-published blog routes (third blog source). Empty when OPINLY_API_KEY
// is unset, so the sitemap is unchanged until the integration goes live.
import { fetchOpinlyCategories, fetchOpinlyRoutes } from "@/lib/opinly";

// Rendering it per request prevents a secretless compilation from freezing an
// incomplete database-backed blog sitemap into the deployment artifact.
export const dynamic = "force-dynamic";

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

function isCanonicalBlogSlug(
  slug: string,
  indexEvidence?: CanonicalRouteContext["indexEvidence"],
): boolean {
  return resolveRouteDisposition(`/blog/${slug}`, { indexEvidence }).disposition === "index";
}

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

function categorySlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function newestValidDate(values: readonly string[]): Date | undefined {
  const timestamps = values
    .map((value) => Date.parse(value))
    .filter((value) => Number.isFinite(value));
  return timestamps.length > 0 ? new Date(Math.max(...timestamps)) : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // /library left STATIC_SITEMAP_PAGES entirely (2026-07-23, orphan empty
  // page, noindexed via pageRobots) — no conditional emission needed anymore.
  const staticEntries = STATIC_PAGES.flatMap(localizedEntries);

  const schoolLessonEntries = INDEXABLE_SCHOOL_LESSON_PATHS
    .filter((path) => resolveRouteDisposition(path).disposition === "index")
    .flatMap((path) =>
      localizedEntries({
        path,
        changeFrequency: "monthly",
        priority: 0.62,
      }),
    );

  const blogEntries = launchReadyStaticPosts(POSTS).filter((post) =>
    isCanonicalBlogSlug(post.slug),
  ).flatMap((post) =>
    localizedEntries({
      path: `/blog/${post.slug}`,
      lastModified: post.updatedAt ? new Date(post.updatedAt) : new Date(post.publishedAt),
      changeFrequency: "monthly",
      priority: 0.78,
    }),
  );

  // Discovery sources fail closed. Serving a smaller sitemap on a transient
  // source outage would make the IndexNow diff interpret live URLs as removals.
  const [dbArticles, opinlyRoutes, opinlyCategories] = await Promise.all([
    publishedArticleCards(),
    fetchOpinlyRoutes({ failOnError: true }),
    fetchOpinlyCategories({ failOnError: true }),
  ]);
  // Static content owns a slug when the code registry and DB collide. The same
  // ownership rule is applied by the blog archive and article resolver.
  const staticSlugs = new Set(POSTS.map((p) => p.slug));
  // The canonical resolver excludes any redirect or gone slug even if a future
  // dynamic allowlist or database row republishes it.
  const dbEntries = dbArticles
    .filter((a) => isCanonicalBlogSlug(a.slug, "approved-dynamic-blog"))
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
  const dbSlugs = new Set(dbArticles.map((a) => a.slug));
  const opinlyEntries = opinlyRoutes.flatMap((r) => {
    if (r.type === "post") {
      if (
        !isLaunchApprovedContent({
          source: "opinly",
          slug: r.slug,
          qualityAdapterApproved: false,
        }) ||
        staticSlugs.has(r.slug) ||
        dbSlugs.has(r.slug) ||
        !isCanonicalBlogSlug(r.slug, "approved-dynamic-blog")
      ) {
        return [];
      }
      return localizedEntries({
        path: `/blog/${r.slug}`,
        lastModified: new Date(r.lastModified),
        changeFrequency: "monthly",
        priority: 0.78,
      });
    }
    // Category archives are emitted separately below after their exact
    // content threshold is verified. Remote authors stay out until a real
    // entity profile is approved; `/authors/kishi` is emitted statically.
    if (r.type === "category" || r.type === "author") return [];
    return [];
  });

  const categoryEntries = opinlyCategories.flatMap((category) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.slug)) return [];

    const publishedSlugs = [
      ...category.posts
        .filter((post) =>
          isLaunchApprovedContent({
            source: "opinly",
            slug: post.slug,
            qualityAdapterApproved: false,
          }) && !staticSlugs.has(post.slug),
        )
        .map((post) => post.slug),
      ...launchReadyStaticPosts(POSTS).filter(
        (post) => categorySlug(post.category) === category.slug,
      ).map((post) => post.slug),
      ...dbArticles
        .filter(
          (article) =>
            categorySlug(article.category || article.cluster) === category.slug &&
            !staticSlugs.has(article.slug),
        )
        .map((article) => article.slug),
    ].filter((slug) => isCanonicalBlogSlug(slug, "approved-dynamic-blog"));

    const path = `/blog/category/${category.slug}`;
    const qualified = isIndexableBlogCategoryArchive({
        title: category.title,
        introduction: category.description,
        publishedSlugs,
      });
    if (
      resolveRouteDisposition(path, {
        indexEvidence: qualified ? "qualified-category-archive" : undefined,
      }).disposition !== "index"
    ) {
      return [];
    }

    return localizedEntries({
      path,
      lastModified: newestValidDate(
        category.posts.map((post) => post.lastPublishedAt),
      ),
      changeFrequency: "weekly",
      priority: 0.58,
    });
  });

  const entries: MetadataRoute.Sitemap = [
    ...staticEntries,
    ...schoolLessonEntries,
    ...blogEntries,
    ...dbEntries,
    ...opinlyEntries,
    ...categoryEntries,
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
