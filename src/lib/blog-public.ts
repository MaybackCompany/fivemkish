import { db } from "@/lib/db";
import {
  REVIEWED_DYNAMIC_SLUGS,
  isLaunchApprovedContent,
} from "@/lib/content-launch-policy";
import { publicPageRecordForPath } from "@/lib/public-page-registry";
import {
  FIVEM_SERVER_STATISTICS_CANDIDATE,
  statisticsPublicationAllowsSlug,
  statisticsPublicationContractAllowsSlug,
  type StatisticsPublicationContract,
} from "@/lib/statistics-contract";

// Public read-side for admin-authored blog articles. Only `published` rows,
// or `scheduled` rows whose scheduledAt has passed, ever leave this module.
// Server-only.

export interface PublicArticleCard {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  cluster: string;
  readingTime: number;
  publishedAt: Date | null;
  updatedAt: Date;
  heroImage: string;
  viewCount: number;
}

export interface RelatedArticleRef {
  slug: string;
  title: string;
  category: string;
}

// Built per query so the scheduled cutoff is the request timestamp. The due
// fallback guarantees on-time public visibility even if the authenticated
// promotion job is delayed; public reads themselves remain side-effect-free.
export function publiclyVisible(now = new Date()) {
  return {
    OR: [
      { status: "published" },
      { status: "scheduled", scheduledAt: { lte: now } },
    ],
  };
}

/**
 * Canonically transition due scheduled rows to published. Each conditional
 * update is race-safe and preserves the intended scheduled timestamp as the
 * public publish timestamp. An optional slug lets the view counter self-heal
 * one due article without revealing or touching drafts.
 */
export async function promoteDueScheduledArticles(
  now = new Date(),
  slug?: string,
  statisticsContract: StatisticsPublicationContract = FIVEM_SERVER_STATISTICS_CANDIDATE,
): Promise<number> {
  const due = await db.blogArticle.findMany({
    where: {
      status: "scheduled",
      scheduledAt: { not: null, lte: now },
      ...(slug ? { slug } : {}),
    },
    select: {
      id: true,
      slug: true,
      scheduledAt: true,
      title: true,
      metaTitle: true,
      metaDescription: true,
      excerpt: true,
      canonicalUrl: true,
      noindex: true,
      authorName: true,
      authorRole: true,
      reviewerName: true,
      reviewerRole: true,
      category: true,
      cluster: true,
      pillarPath: true,
      funnelStage: true,
      targetQueryTheme: true,
      primaryCta: true,
      secondaryCta: true,
      stickyCtaMode: true,
      stickyCtaLabel: true,
      stickyCtaHref: true,
      heroImage: true,
      ogImage: true,
      videoUrl: true,
      readingTime: true,
      quickAnswer: true,
      bodyMd: true,
      checklistMd: true,
      tableMd: true,
      commonMistakesMd: true,
      quasarOpinionMd: true,
      faqJson: true,
      sourcesJson: true,
      relatedSlugsJson: true,
      pricingJson: true,
      leadMagnetJson: true,
      stepsMd: true,
      blocksJson: true,
    },
  });
  const publishableDue = due.filter((article) =>
    statisticsPublicationAllowsSlug(
      article.slug,
      statisticsContract,
      now,
      article,
    ),
  );
  if (publishableDue.length === 0) return 0;

  const updates = await db.$transaction(
    publishableDue.map((article) =>
      db.blogArticle.updateMany({
        where: {
          id: article.id,
          status: "scheduled",
          scheduledAt: { not: null, lte: now },
        },
        data: {
          status: "published",
          publishedAt: article.scheduledAt ?? now,
          scheduledAt: null,
        },
      }),
    ),
  );

  return updates.reduce((total, update) => total + update.count, 0);
}

export async function publishedArticleCards(): Promise<PublicArticleCard[]> {
  const rows = await db.blogArticle.findMany({
    where: {
      ...publiclyVisible(),
      slug: { in: [...REVIEWED_DYNAMIC_SLUGS.database] },
    },
    orderBy: { publishedAt: "desc" },
  });

  // Scheduled-but-live rows have no publishedAt yet; their scheduled slot is
  // the public publish date.
  return rows
    .filter((article) =>
      isLaunchApprovedContent({ source: "database", article }),
    )
    .map((article) => ({
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      category: article.category,
      cluster: article.cluster,
      readingTime: article.readingTime,
      publishedAt: article.publishedAt ?? article.scheduledAt,
      updatedAt: article.updatedAt,
      heroImage: article.heroImage,
      viewCount: article.viewCount,
    }))
    .sort(
      (a, b) =>
        (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0),
    );
}

export async function publishedArticleBySlug(
  slug: string,
  statisticsContract: StatisticsPublicationContract = FIVEM_SERVER_STATISTICS_CANDIDATE,
  now = new Date(),
) {
  if (
    !statisticsPublicationContractAllowsSlug(slug, statisticsContract, now)
  ) {
    return null;
  }
  const article = await db.blogArticle.findFirst({
    where: { slug, ...publiclyVisible() },
  });
  if (!article) return null;
  if (
    !statisticsPublicationAllowsSlug(
      slug,
      statisticsContract,
      now,
      article,
    )
  ) {
    return null;
  }
  return { ...article, publishedAt: article.publishedAt ?? article.scheduledAt };
}

/** Which of the given slugs are approved for public DB discovery. */
export async function publicArticleRefs(slugs: string[]): Promise<RelatedArticleRef[]> {
  const reviewedSlugs = slugs.filter((slug) =>
    REVIEWED_DYNAMIC_SLUGS.database.includes(slug),
  );
  if (reviewedSlugs.length === 0) return [];
  const articles = await db.blogArticle.findMany({
    where: { slug: { in: reviewedSlugs }, ...publiclyVisible() },
  });
  return articles
    .filter((article) =>
      isLaunchApprovedContent({ source: "database", article }),
    )
    .map(({ slug, title, category }) => ({ slug, title, category }));
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");
}

/** Route registered entity owners to their canonical profile page. */
export function publicAuthorArchivePath(slug: string): string {
  const owner = publicPageRecordForPath(`/authors/${slug}`);
  return owner?.pageType === "author" &&
    owner.disposition === "index" &&
    owner.canonical
    ? owner.canonical
    : `/blog/authors/${slug}`;
}

/** Blog OS settings (id "default") with safe fallbacks; cached per request
    via React's default fetch dedup is unnecessary here - one cheap row. */
export async function blogSettings() {
  const s = await db.blogSettings.findUnique({ where: { id: "default" } }).catch(() => null);
  return {
    blogName: s?.blogName || "FiveM Coach Blog",
    blogSubtitle: s?.blogSubtitle || "Guides, audits, and growth systems for FiveM builders.",
    defaultAuthor: s?.defaultAuthor || "FiveMCoach",
    titleTemplate: s?.titleTemplate?.includes("%s") ? s.titleTemplate : "%s | FiveM Coach",
    descriptionTemplate: s?.descriptionTemplate || "",
    defaultOgImage: s?.defaultOgImage || "",
  };
}
