import "../../blog-os.css";

import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { localePathPrefix, DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/config";
import { defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { blogFontVars } from "@/lib/blog-fonts";
import {
  fetchOpinlyCategories,
  fetchOpinlyPosts,
  opinlyImageUrl,
  type OpinlyListPost,
} from "@/lib/opinly";
import { categoryHue } from "../../category-hue";

// Opinly category listing: /blog/category/[slug]. Fed by /v1/content/categories
// (name + description) and /v1/content/posts?category= (the actual page of
// posts, cursor-paginated like the index).

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ cursor?: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const { cursor } = await searchParams;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const categories = await fetchOpinlyCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const title = `${category.title} Guides | FiveM Coach`;
  const description =
    category.description || `${category.title} guides and articles from FiveM Coach.`;

  return {
    title,
    description,
    alternates: pageAlternates(locale, `/blog/category/${slug}`),
    ...(cursor ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: localeUrl(locale, `/blog/category/${slug}`),
      type: "website",
      siteName: "FiveM Coach",
      images: defaultOgImages(title),
    },
  };
}

function PostCard({ post, locale }: { post: OpinlyListPost; locale: Locale }) {
  const category = post.category?.name ?? "Guide";
  const image = opinlyImageUrl(post.image?.fileKey);
  return (
    <Link href={`${localePathPrefix(locale)}/blog/${post.slug}`} className="related-card">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- remote CDN URLs, explicit dims
        <img
          src={image}
          alt={post.image?.alt || post.title}
          width={640}
          height={400}
          loading="lazy"
          decoding="async"
          style={{ width: "100%", height: "auto", borderRadius: 8, marginBottom: 10 }}
        />
      )}
      <div
        className="meta"
        style={{ marginBottom: 8, "--cat-h": categoryHue(category) } as CSSProperties}
      >
        <span className="cat">
          <span className="dot" aria-hidden />
          {category}
        </span>
        <span>·</span>
        <span>{fmtDate(post.firstPublishedAt)}</span>
      </div>
      <div className="t">{post.title}</div>
      <p style={{ color: "var(--bos-muted)", fontSize: 14, margin: "8px 0 0" }}>
        {post.description}
      </p>
    </Link>
  );
}

export default async function BlogCategoryPage({ params, searchParams }: Props) {
  const { locale: rawLocale, slug } = await params;
  const { cursor } = await searchParams;
  if (!isLocale(rawLocale)) notFound();

  const [categories, page] = await Promise.all([
    fetchOpinlyCategories(),
    fetchOpinlyPosts({ category: slug, limit: 12, ...(cursor ? { cursor } : {}) }),
  ]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const posts = page?.data ?? [];
  const url = localeUrl(rawLocale, `/blog/category/${slug}`);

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
        { "@type": "ListItem", position: 1, name: "Home", item: localeUrl(rawLocale, "") },
        { "@type": "ListItem", position: 2, name: "Blog", item: localeUrl(rawLocale, "/blog") },
        { "@type": "ListItem", position: 3, name: category.title, item: url },
      ],
    },
  ];

  return (
    <div className={`blog-os min-h-screen ${blogFontVars}`}>
      {jsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main id="main-content" className="pb-20">
        <header
          className="aurora"
          style={{ borderBottom: "1px solid var(--bos-border-soft)", paddingBottom: 40, marginBottom: 40 }}
        >
          <div className="idx-hero">
            <div style={{ marginBottom: 16 }}>
              <Link href={`/${rawLocale}/blog`} className="bos-btn sm">
                All guides
              </Link>
            </div>
            <span className="bos-badge">Topic</span>
            <h1>{category.title}</h1>
            {category.description && <p>{category.description}</p>}
          </div>
        </header>

        <section className="pub-wrap" aria-label={`${category.title} guides`}>
          {posts.length === 0 ? (
            <p style={{ color: "var(--bos-muted)", fontSize: 15 }}>
              No posts in this topic yet.
            </p>
          ) : (
            <div className="related-grid cols3">
              {posts.map((p) => (
                <PostCard key={p.slug} post={p} locale={rawLocale} />
              ))}
            </div>
          )}
        </section>

        {(cursor || (page?.has_more && page.next_cursor)) && (
          <nav
            className="pub-wrap"
            style={{ marginTop: 28, display: "flex", gap: 12 }}
            aria-label="Post pagination"
          >
            {cursor && (
              <Link href={`/${rawLocale}/blog/category/${slug}`} className="bos-btn sm">
                Newest posts
              </Link>
            )}
            {page?.has_more && page.next_cursor && (
              <Link
                href={`/${rawLocale}/blog/category/${slug}?cursor=${encodeURIComponent(page.next_cursor)}`}
                className="bos-btn sm"
              >
                Older posts
              </Link>
            )}
          </nav>
        )}
      </main>
    </div>
  );
}

