import "../../blog-os.css";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type BlogCardData } from "@/components/blog/BlogCard";
import { BlogGridRow } from "@/components/blog/BlogGrid";
import { BlogFourArticleCard, type BlogFourArticle } from "@/components/blog-4";
import { POSTS } from "@/content/blog/posts";
import { localePathPrefix, DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/config";
import { publishedArticleCards } from "@/lib/blog-public";
import { isIndexableBlogCategoryArchive } from "@/lib/content-index-policy";
import {
  defaultOgImages,
  pageAlternates,
  pageRobots,
  PUBLIC_NOINDEX_ROBOTS,
} from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { blogFontVars } from "@/lib/blog-fonts";
import {
  fetchOpinlyCategories,
  fetchOpinlyPosts,
  opinlyImageUrl,
  type OpinlyListPost,
} from "@/lib/opinly";
import {
  type CanonicalRouteContext,
  resolveRouteDisposition,
} from "@/lib/public-routes";
import { serializeJsonLd } from "@/lib/jsonld";
import { isLaunchApprovedContent, launchReadyStaticPosts } from "@/lib/content-launch-policy";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ cursor?: string }>;
}

interface ArchiveCategory {
  slug: string;
  title: string;
  description: string;
}

function isCanonicalBlogSlug(
  slug: string,
  indexEvidence?: CanonicalRouteContext["indexEvidence"],
): boolean {
  return resolveRouteDisposition(`/blog/${slug}`, { indexEvidence }).disposition === "index";
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const PUBLIC_STATIC_POSTS = launchReadyStaticPosts(POSTS).filter((post) =>
  isCanonicalBlogSlug(post.slug),
);
const ALL_STATIC_SLUGS = new Set(POSTS.map((post) => post.slug));

// Category archives are discovery surfaces, so they share the launch list.
const ARCHIVE_STATIC_POSTS = PUBLIC_STATIC_POSTS;

const STATIC_CATEGORIES = Array.from(
  new Map(
    ARCHIVE_STATIC_POSTS.map((post) => [
      slugify(post.category),
      {
        slug: slugify(post.category),
        title: post.category,
        description: `Practical FiveM guidance for builders working with ${post.category.toLowerCase()}.`,
      },
    ]),
  ).values(),
);

async function dbArticlesSafe() {
  return publishedArticleCards().catch(() => []);
}

function dbCategory(slug: string, articles: Awaited<ReturnType<typeof publishedArticleCards>>): ArchiveCategory | null {
  const article = articles.find((item) => slugify(item.category || item.cluster) === slug);
  if (!article) return null;
  const title = article.category || article.cluster;
  return {
    slug,
    title,
    description: `Practical FiveM guidance for builders working with ${title.toLowerCase()}.`,
  };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const { cursor } = await searchParams;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [categories, dbArticles] = await Promise.all([
    fetchOpinlyCategories(),
    dbArticlesSafe(),
  ]);
  const opinlyCategory = categories.find((item) => item.slug === slug);
  const staticPosts = PUBLIC_STATIC_POSTS.filter(
    (post) => slugify(post.category) === slug,
  );
  const dbPosts = dbArticles.filter(
    (article) =>
      slugify(article.category || article.cluster) === slug &&
      !ALL_STATIC_SLUGS.has(article.slug),
  );
  const category =
    opinlyCategory ??
    STATIC_CATEGORIES.find((item) => item.slug === slug) ??
    dbCategory(slug, dbArticles);
  if (!category) notFound();

  const title = `${category.title} Guides | FiveMCoach`;
  const description = category.description || `${category.title} guides and articles from FiveMCoach.`;
  const path = `/blog/category/${slug}`;
  const alternates = pageAlternates(locale, path);
  const archiveIsIndexable =
    !cursor &&
    isIndexableBlogCategoryArchive({
      title: category.title,
      introduction: category.description,
      publishedSlugs: [
        ...(opinlyCategory?.posts
          .filter(
            (post) =>
              isLaunchApprovedContent({
                source: "opinly",
                slug: post.slug,
                qualityAdapterApproved: false,
              }) && !ALL_STATIC_SLUGS.has(post.slug),
          )
          .map((post) => post.slug) ?? []),
        ...staticPosts.map((post) => post.slug),
        ...dbPosts.map((post) => post.slug),
      ].filter((postSlug) =>
        isCanonicalBlogSlug(postSlug, "approved-dynamic-blog"),
      ),
    });
  const archiveDisposition = resolveRouteDisposition(path, {
    indexEvidence: archiveIsIndexable
      ? "qualified-category-archive"
      : undefined,
  });

  return {
    title,
    description,
    alternates,
    robots: archiveDisposition.disposition === "index"
      ? pageRobots(locale, path)
      : PUBLIC_NOINDEX_ROBOTS,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      type: "website",
      siteName: "FiveMCoach",
      images: defaultOgImages(title),
    },
  };
}

function opinlyCard(post: OpinlyListPost): BlogCardData {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.description,
    category: post.category?.name ?? "Guide",
    readingTime: null,
    date: post.firstPublishedAt,
    author: post.author?.name ?? "FiveM Coach",
    heroImage: opinlyImageUrl(post.image?.fileKey),
  };
}

function dedupeCards(cards: BlogCardData[]): BlogCardData[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    if (seen.has(card.slug)) return false;
    seen.add(card.slug);
    return true;
  });
}

export default async function BlogCategoryPage({ params, searchParams }: Props) {
  const { locale: rawLocale, slug } = await params;
  const { cursor } = await searchParams;
  if (!isLocale(rawLocale)) notFound();

  const [categories, opinlyPage, allDbArticles] = await Promise.all([
    fetchOpinlyCategories(),
    fetchOpinlyPosts({ category: slug, limit: 12, ...(cursor ? { cursor } : {}) }),
    dbArticlesSafe(),
  ]);
  const staticCategory = STATIC_CATEGORIES.find((item) => item.slug === slug);
  const staticPosts = ARCHIVE_STATIC_POSTS.filter(
    (post) => slugify(post.category) === slug,
  );
  const dbPosts = allDbArticles.filter(
    (article) =>
      slugify(article.category || article.cluster) === slug &&
      !ALL_STATIC_SLUGS.has(article.slug) &&
      isCanonicalBlogSlug(article.slug, "approved-dynamic-blog"),
  );
  const category =
    categories.find((item) => item.slug === slug) ??
    staticCategory ??
    dbCategory(slug, dbPosts) ??
    (opinlyPage?.data[0]?.category
      ? {
          slug,
          title: opinlyPage.data[0].category.name,
          description: `${opinlyPage.data[0].category.name} guides and articles from FiveM Coach.`,
        }
      : null);
  if (!category) notFound();

  const staticCards: BlogCardData[] = staticPosts.map((post) => ({
    slug: post.slug,
    title: post.title,
    excerpt: post.description,
    category: post.category,
    readingTime: post.readingTime,
    date: post.publishedAt,
    author: post.author.name,
    heroImage: post.heroImage ?? null,
  }));
  const dbCards: BlogCardData[] = dbPosts.map((article) => ({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    category: article.category || article.cluster,
    readingTime: article.readingTime,
    date: article.publishedAt?.toISOString() ?? null,
    author: "FiveM Coach",
    heroImage: article.heroImage,
  }));
  const opinlyCards = (opinlyPage?.data ?? [])
    .filter(
      (post) =>
        isLaunchApprovedContent({
          source: "opinly",
          slug: post.slug,
          qualityAdapterApproved: false,
        }) &&
        !ALL_STATIC_SLUGS.has(post.slug) &&
        isCanonicalBlogSlug(post.slug, "approved-dynamic-blog"),
    )
    .map(opinlyCard);
  const cards = dedupeCards(cursor ? opinlyCards : [...staticCards, ...dbCards, ...opinlyCards]).sort(
    (a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0),
  );
  const tailarkCards: BlogFourArticle[] = cards.map((card) => ({
    slug: card.slug,
    title: card.title,
    description: card.excerpt,
    category: card.category,
    image: card.heroImage || "/brand/fivemcoach/mark-light.png",
    date: card.date,
    author: card.author,
    href: `${localePathPrefix(rawLocale)}/blog/${card.slug}`,
  }));
  const prefix = localePathPrefix(rawLocale);
  const url = pageAlternates(rawLocale, `/blog/category/${slug}`).canonical;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${category.title} Guides`,
      url,
      ...(category.description ? { description: category.description } : {}),
      publisher: publisherRef(),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: pageAlternates(rawLocale, "/").canonical },
        { "@type": "ListItem", position: 2, name: "Blog", item: pageAlternates(rawLocale, "/blog").canonical },
        { "@type": "ListItem", position: 3, name: category.title, item: url },
      ],
    },
  ];

  return (
    <div className={`blog-os blog-grid2-page min-h-screen ${blogFontVars}`}>
      {jsonLd.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}

      <main id="main-content" className="blog-grid2 blog-grid2-archive">
        <BlogGridRow>
          <header className="blog-grid2-archive__header">
            <nav aria-label="Breadcrumb">
              <Link href={`${prefix}/blog`}>Blog</Link>
              <span aria-hidden="true">/</span>
              <span>Topic</span>
            </nav>
            <span>Topic archive</span>
            <h1>{category.title}</h1>
            {category.description && <p>{category.description}</p>}
          </header>
        </BlogGridRow>

        <BlogGridRow flush>
          {cards.length === 0 ? (
            <section className="blog-grid2-empty" aria-label={`${category.title} guides`}>
              <h2>No posts in this topic yet.</h2>
              <Link href={`${prefix}/blog`} className="bos-btn sm">
                Browse all guides
              </Link>
            </section>
          ) : (
            <section className="grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-3" aria-label={`${category.title} guides`}>
              {tailarkCards.map((card, index) => (
                <BlogFourArticleCard key={card.slug} article={card} index={index} />
              ))}
            </section>
          )}
        </BlogGridRow>

        {(cursor || (opinlyPage?.has_more && opinlyPage.next_cursor)) && (
          <BlogGridRow>
            <nav className="blog-grid2-pagination" aria-label="Post pagination">
              {cursor && (
                <Link href={`${prefix}/blog/category/${slug}`} className="bos-btn sm">
                  Newest posts
                </Link>
              )}
              {opinlyPage?.has_more && opinlyPage.next_cursor && (
                <Link
                  href={`${prefix}/blog/category/${slug}?cursor=${encodeURIComponent(opinlyPage.next_cursor)}`}
                  className="bos-btn sm"
                >
                  Older posts
                </Link>
              )}
            </nav>
          </BlogGridRow>
        )}
      </main>
    </div>
  );
}
