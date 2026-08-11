import { db } from "@/lib/db";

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

// Built per query so the scheduled cutoff is the request timestamp.
// Scheduled rows that have passed their scheduledAt are surfaced in the query
// filter below but are NOT auto-promoted here. promoteDueScheduled() has been
// intentionally removed from this read path to prevent silent auto-publishing
// on every public GET request.
// TODO: wire promoteDueScheduled() behind an explicit admin or cron route
//       (e.g. POST /api/admin/blog/promote-scheduled) before re-enabling it.
function publiclyVisible() {
  return {
    OR: [
      { status: "published" },
      { status: "scheduled", scheduledAt: { lte: new Date() } },
    ],
  };
}

export async function publishedArticleCards(): Promise<PublicArticleCard[]> {
  const rows = await db.blogArticle.findMany({
    where: publiclyVisible(),
    orderBy: { publishedAt: "desc" },
    select: {
      slug: true,
      title: true,
      excerpt: true,
      category: true,
      cluster: true,
      readingTime: true,
      publishedAt: true,
      scheduledAt: true,
      updatedAt: true,
      heroImage: true,
      viewCount: true,
    },
  });

  // Scheduled-but-live rows have no publishedAt yet; their scheduled slot is
  // the public publish date.
  return rows.map(({ scheduledAt, ...row }) => ({
    ...row,
    publishedAt: row.publishedAt ?? scheduledAt,
  }));
}

export async function publishedArticleBySlug(slug: string) {
  const article = await db.blogArticle.findFirst({
    where: { slug, ...publiclyVisible() },
  });
  if (!article) return null;
  return { ...article, publishedAt: article.publishedAt ?? article.scheduledAt };
}

export async function publishedArticleSlugs(): Promise<
  { slug: string; updatedAt: Date; noindex: boolean }[]
> {
  return db.blogArticle.findMany({
    where: publiclyVisible(),
    select: { slug: true, updatedAt: true, noindex: true },
  });
}

/** Which of the given slugs resolve to publicly visible DB articles. */
export async function publicArticleRefs(slugs: string[]): Promise<RelatedArticleRef[]> {
  if (slugs.length === 0) return [];
  return db.blogArticle.findMany({
    where: { slug: { in: slugs }, ...publiclyVisible() },
    select: { slug: true, title: true, category: true },
  });
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");
}

/** Blog OS settings (id "default") with safe fallbacks; cached per request
    via React's default fetch dedup is unnecessary here - one cheap row. */
export async function blogSettings() {
  const s = await db.blogSettings.findUnique({ where: { id: "default" } }).catch(() => null);
  return {
    blogName: s?.blogName || "FiveM Coach Blog",
    blogSubtitle: s?.blogSubtitle || "Guides, audits, and growth systems for FiveM builders.",
    defaultAuthor: s?.defaultAuthor || "Quasar Team",
    titleTemplate: s?.titleTemplate?.includes("%s") ? s.titleTemplate : "%s | FiveM Coach",
    descriptionTemplate: s?.descriptionTemplate || "",
    defaultOgImage: s?.defaultOgImage || "",
  };
}

