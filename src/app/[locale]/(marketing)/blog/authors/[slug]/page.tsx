import "../../blog-os.css";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { type BlogCardData } from "@/components/blog/BlogCard";
import { BlogGridRow } from "@/components/blog/BlogGrid";
import { BlogFourArticleCard, type BlogFourArticle } from "@/components/blog-4";
import { POSTS } from "@/content/blog/posts";
import { publicAuthorArchivePath } from "@/lib/blog-public";
import { DEFAULT_LOCALE, LOCALES, localePathPrefix, type Locale } from "@/i18n/config";
import { defaultOgImages, pageAlternates, PUBLIC_NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { blogFontVars } from "@/lib/blog-fonts";
import { fetchOpinlyAuthor, opinlyImageUrl } from "@/lib/opinly";
import { serializeJsonLd } from "@/lib/jsonld";
import { isLaunchApprovedContent, launchReadyStaticPosts } from "@/lib/content-launch-policy";
import {
  type CanonicalRouteContext,
  resolveRouteDisposition,
} from "@/lib/public-routes";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isCanonicalBlogSlug(
  slug: string,
  indexEvidence?: CanonicalRouteContext["indexEvidence"],
): boolean {
  return resolveRouteDisposition(`/blog/${slug}`, { indexEvidence }).disposition === "index";
}

function staticAuthor(slug: string) {
  const posts = launchReadyStaticPosts(POSTS).filter(
    (post) => slugify(post.author.name) === slug && isCanonicalBlogSlug(post.slug),
  );
  if (posts.length === 0) return null;
  const first = posts[0].author;
  return {
    name: first.name,
    slug,
    bio: first.role,
    image: first.image ? { fileKey: first.image, alt: first.name } : null,
    posts,
  };
}

const ALL_STATIC_SLUGS = new Set(POSTS.map((post) => post.slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const routePath = `/blog/authors/${slug}`;
  const ownerPath = publicAuthorArchivePath(slug);
  const author =
    ownerPath !== routePath
      ? staticAuthor(slug)
      : (await fetchOpinlyAuthor(slug)) ?? staticAuthor(slug);
  if (!author) notFound();

  const title = `${author.name}, Author | FiveM Coach`;
  const description = author.bio || `Guides and articles by ${author.name} on FiveM Coach.`;
  const alternates = pageAlternates(locale, ownerPath);

  return {
    title,
    description,
    alternates,
    robots: PUBLIC_NOINDEX_ROBOTS,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      type: "profile",
      siteName: "FiveM Coach",
      images: defaultOgImages(title),
    },
  };
}

export default async function BlogAuthorPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) notFound();

  const ownerPath = publicAuthorArchivePath(slug);
  if (ownerPath !== `/blog/authors/${slug}`) {
    permanentRedirect(`${localePathPrefix(rawLocale)}${ownerPath}`);
  }

  const opinlyAuthor = await fetchOpinlyAuthor(slug);
  const author = opinlyAuthor ?? staticAuthor(slug);
  if (!author) notFound();

  const prefix = localePathPrefix(rawLocale);
  const url = pageAlternates(rawLocale, ownerPath).canonical;
  const avatar = author.image?.fileKey
    ? author.image.fileKey.startsWith("/")
      ? author.image.fileKey
      : opinlyImageUrl(author.image.fileKey)
    : null;
  const cards: BlogCardData[] = author.posts
    .filter(
      (post) =>
        ("firstPublishedAt" in post
          ? isLaunchApprovedContent({
              source: "opinly",
              slug: post.slug,
              qualityAdapterApproved: false,
            })
          : isLaunchApprovedContent({ source: "static", slug: post.slug })) &&
        !("firstPublishedAt" in post && ALL_STATIC_SLUGS.has(post.slug)) &&
        isCanonicalBlogSlug(
          post.slug,
          "firstPublishedAt" in post ? "approved-dynamic-blog" : undefined,
        ),
    )
    .map((post) => {
      const isStaticPost = "publishedAt" in post;
      return {
        slug: post.slug,
        title: post.title,
        excerpt: post.description,
        category: isStaticPost ? post.category : post.category?.name ?? "Guide",
        readingTime: isStaticPost ? post.readingTime : null,
        date: isStaticPost ? post.publishedAt : post.firstPublishedAt,
        author: author.name,
        heroImage: isStaticPost
          ? post.heroImage ?? null
          : opinlyImageUrl(post.image?.fileKey),
      };
    })
    .sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0));
  const tailarkCards: BlogFourArticle[] = cards.map((card) => ({
    slug: card.slug,
    title: card.title,
    description: card.excerpt,
    category: card.category,
    image: card.heroImage || "/brand/fivemcoach/mark-light.png",
    date: card.date,
    author: card.author,
    href: `${prefix}/blog/${card.slug}`,
  }));
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url,
      mainEntity: {
        "@type": "Person",
        name: author.name,
        url,
        ...(author.bio ? { description: author.bio } : {}),
        ...(avatar ? { image: avatar } : {}),
      },
      publisher: publisherRef(),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: pageAlternates(rawLocale, "/").canonical },
        { "@type": "ListItem", position: 2, name: "Blog", item: pageAlternates(rawLocale, "/blog").canonical },
        { "@type": "ListItem", position: 3, name: author.name, item: url },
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
              <span>Author</span>
            </nav>
            <span>Author archive</span>
            <div className="blog-grid2-archive__identity">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- local or Opinly-hosted author image
                <img src={avatar} alt={author.name} width={64} height={64} decoding="async" />
              ) : (
                <span aria-hidden="true">{initials(author.name)}</span>
              )}
              <h1>{author.name}</h1>
            </div>
            {author.bio && <p>{author.bio}</p>}
          </header>
        </BlogGridRow>

        <BlogGridRow flush>
          {cards.length === 0 ? (
            <section className="blog-grid2-empty" aria-label={`Guides by ${author.name}`}>
              <h2>No published posts yet.</h2>
              <Link href={`${prefix}/blog`} className="bos-btn sm">
                Browse all guides
              </Link>
            </section>
          ) : (
            <section className="grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-3" aria-label={`Guides by ${author.name}`}>
              {tailarkCards.map((card, index) => (
                <BlogFourArticleCard key={card.slug} article={card} index={index} />
              ))}
            </section>
          )}
        </BlogGridRow>
      </main>
    </div>
  );
}
