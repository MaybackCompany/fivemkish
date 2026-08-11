import "../blog-os.css";

import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  POSTS,
  getAllPostSlugs,
  getPostBySlug,
  type BlogPost,
} from "@/content/blog/posts";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES, localePathPrefix, type Locale } from "@/i18n/config";
import { blogSettings, publicArticleRefs, publishedArticleBySlug, publishedArticleCards } from "@/lib/blog-public";
import { SITE_URL, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import {
  fetchOpinlyPost,
  fetchOpinlyPosts,
  opinlyImageUrl,
  opinlyReadingTime,
  type OpinlyFullPost,
} from "@/lib/opinly";
import { OpinlyArticle, type OpinlyRelatedItem } from "./OpinlyArticle";
import { categoryHue } from "../category-hue";
import { NewsletterForm } from "../NewsletterForm";
import { blogFontVars } from "@/lib/blog-fonts";
import { ogCoverSocial } from "@/lib/blog-og";
import { processArticleBody } from "./article-body";
import {
  CodeCopy,
  ReadProgress,
  ShareRow,
  StickyCta,
  TocRail,
  ZeroTrustOutboundTracker,
} from "./ArticleChrome";
import { DbArticle, type RelatedItem } from "./DbArticle";
import { PrevNext, type PrevNextRef } from "./PrevNext";
import { ViewPing } from "./ViewPing";
import { LEGACY_BLOG_SLUGS } from "@/lib/legacy-redirects";

// DB-authored articles resolve at request time; registry posts stay static.
export const dynamicParams = true;
// ISR: emit s-maxage so Cloudflare can edge-cache article HTML (revalidated
// hourly). No per-user data is rendered, so a shared cached page is correct.
export const revalidate = 3600;

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function postPath(locale: Locale, post: BlogPost) {
  // A canonicalPath already carrying this locale's prefix (or, for the
  // default locale, any unprefixed path) is used verbatim.
  const prefix = localePathPrefix(locale);
  if (
    post.canonicalPath &&
    (prefix === ""
      ? !isLocale(post.canonicalPath.split("/")[1] ?? "")
      : post.canonicalPath.startsWith(`${prefix}/`))
  ) {
    return post.canonicalPath;
  }

  return `${prefix}/blog/${post.slug}`;
}

function normalizeHref(locale: Locale, href: string) {
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("#")) {
    return href;
  }

  const prefix = localePathPrefix(locale);

  // Legacy content hrefs authored as "/en/..." (pre 2026-08-10 migration):
  // strip the retired prefix, then re-localize.
  if (href.startsWith("/en/")) {
    return `${prefix}${href.slice(3)}`;
  }

  return `${prefix}${href.startsWith("/") ? href : `/${href}`}`;
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function generateStaticParams() {
  return LOCALES.flatMap((locale) =>
    getAllPostSlugs().map((slug) => ({ locale, slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const post = getPostBySlug(slug);
  if (!post) {
    const article = await publishedArticleBySlug(slug);
    // notFound() here (not a "Not found" title): with blocking render for
    // crawlers (next.config htmlLimitedBots) this resolves before any bytes
    // stream, so bots get a real HTTP 404 instead of a 200 soft-404 shell.
    if (!article) {
      // Third source: Opinly-published posts (static registry and DB win on
      // slug collision, matching the existing static-first rule).
      const opinly = await fetchOpinlyPost(slug);
      if (!opinly) notFound();
      return buildOpinlyMetadata(opinly, locale);
    }
    // Blog OS settings drive the title template and the OG/description
    // fallbacks, so the admin Settings screen actually steers the public SEO.
    const settings = await blogSettings();
    const url = localeUrl(locale, `/blog/${article.slug}`);
    // Per-post generated cover as the social image (not the one shared default),
    // so every DB post gets a keyword-legible 1200x630 card on share.
    const og =
      article.ogImage ||
      ogCoverSocial({
        title: article.metaTitle || article.title,
        category: article.category || article.cluster,
        author: article.authorName || "FiveM Coach",
        readingTime: article.readingTime,
      });
    // canonicalUrl overrides the canonical, but hreflang still ships.
    const alternates = pageAlternates(locale, `/blog/${article.slug}`);
    return {
      title: settings.titleTemplate.replace("%s", article.metaTitle || article.title),
      description: article.metaDescription || settings.descriptionTemplate || undefined,
      authors: [{ name: article.authorName }],
      alternates: article.canonicalUrl
        ? { ...alternates, canonical: article.canonicalUrl }
        : alternates,
      robots: article.noindex ? { index: false, follow: true } : undefined,
      openGraph: {
        title: article.metaTitle || article.title,
        description: article.metaDescription,
        url,
        type: "article",
        siteName: "FiveM Coach",
        images: [{ url: og, width: 1200, height: 630, alt: article.title }],
        locale: LOCALE_META[locale].intlLocale,
      },
      twitter: { card: "summary_large_image", title: article.metaTitle || article.title, description: article.metaDescription, images: [og] },
    };
  }

  const url = `${SITE_URL}${postPath(locale, post)}`;
  // Static posts carry a real heroImage for the on-page hero, but for the social
  // card a keyword-legible generated cover beats a cropped diagram/SVG (and some
  // platforms will not render an SVG og:image). So social = ogImage or the
  // generated card, never the one shared default.
  const ogImage =
    post.ogImage ||
    ogCoverSocial({
      title: post.metaTitle ?? post.title,
      category: post.category,
      author: post.author.name,
      readingTime: post.readingTime,
    });

  return {
    title: `${post.metaTitle ?? post.title} | FiveM Coach`,
    description: post.description,
    authors: [{ name: post.author.name, url: post.author.url }],
    // Canonical policy: pageAlternates decides, EXCEPT for an explicit
    // per-post canonicalPath (an editorial override, orthogonal to locale).
    //
    // This previously forced `canonical: url`, where url = SITE_URL +
    // postPath(locale, post) = `/${locale}/blog/${slug}`. That made every
    // static post SELF-CANONICAL in whatever locale was requested, on a path
    // not registered in LOCALIZED_PATHS — overwriting the en-consolidation
    // pageAlternates had computed one token earlier, and contradicting the DB
    // article branch above, which consolidates to /en correctly.
    //
    // Nothing had caught fire only because two masks hid it: the [locale]
    // layout noindexes non-en, and the proxy 308s crawlers off non-en
    // prefixes. Both are UA-gated or layout-level; neither is a canonical
    // signal, and this workstream is in the business of relaxing exactly those.
    //
    // Cost of the fix: zero traffic (the non-en variants are noindexed today,
    // so nothing is de-indexed). Benefit: blog equity consolidates on
    // /en/blog/<slug>, which is where every backlink already points, and the
    // blog becomes registerable later without a canonical migration.
    alternates: post.canonicalPath
      ? { ...pageAlternates(locale, `/blog/${post.slug}`), canonical: url }
      : pageAlternates(locale, `/blog/${post.slug}`),
    openGraph: {
      title: post.metaTitle ?? post.title,
      description: post.description,
      url,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt ?? post.publishedAt,
      authors: [post.author.name],
      tags: [...post.tags],
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
      locale: LOCALE_META[locale].intlLocale,
    },
    twitter: {
      card: "summary_large_image",
      title: post.metaTitle ?? post.title,
      description: post.description,
      images: [ogImage],
    },
  };
}

function buildPostJsonLd(post: BlogPost, locale: Locale) {
  const url = `${SITE_URL}${postPath(locale, post)}`;
  const blogUrl = localeUrl(locale, "/blog");

  const blogPosting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    url,
    mainEntityOfPage: url,
    // Voice/answer engines: point at the rendered aiAnswerTarget block (the
    // article's opening "Quick answer"), the post's designed extractable passage.
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [".art-quick-answer"],
    },
    // Absolutize a same-origin heroImage ("/images/…") so the schema image is a
    // valid absolute URL; remote heroImages and ogImage are already absolute.
    image: post.heroImage
      ? post.heroImage.startsWith("http")
        ? post.heroImage
        : `${SITE_URL}${post.heroImage}`
      : post.ogImage ||
        ogCoverSocial({
          title: post.title,
          category: post.category,
          author: post.author.name,
          readingTime: post.readingTime,
        }),
    // Kishi resolves to the canonical founder Person (#kishi) + bio page so the
    // article links to the author authority graph; others keep their own byline.
    author:
      post.author.name === "Kishi"
        ? {
            "@type": "Person",
            "@id": `${SITE_URL}/#kishi`,
            name: "Kishi",
            jobTitle: post.author.role,
            url: `${SITE_URL}/authors/kishi`,
          }
        : {
            "@type": "Person",
            name: post.author.name,
            jobTitle: post.author.role,
            url: post.author.url,
          },
    reviewedBy: post.reviewedBy
      ? {
          "@type": "Person",
          name: post.reviewedBy.name,
          jobTitle: post.reviewedBy.role,
          url: post.reviewedBy.url,
        }
      : undefined,
    publisher: publisherRef(),
    keywords: [...post.tags, ...post.primaryQueryCluster].join(", "),
    articleSection: post.category,
    inLanguage: LOCALE_META[locale].intlLocale,
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: localeUrl(locale, "") },
      { "@type": "ListItem", position: 2, name: "Blog", item: blogUrl },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  // B11: emit FAQPage when the article carries FAQ items (the q/a are already
  // rendered in-page for readers, so the schema reflects real on-page content).
  const faqPage =
    post.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }
      : null;

  return faqPage ? [blogPosting, breadcrumb, faqPage] : [blogPosting, breadcrumb];
}

// ---------------------------------------------------------------------------
// Opinly source (third fallback after the static registry and the DB Blog OS)
// ---------------------------------------------------------------------------

function opinlyCover(post: OpinlyFullPost): string {
  return (
    opinlyImageUrl(post.titleFile?.fileKey) ||
    ogCoverSocial({
      title: post.metaTitle || post.title,
      category: post.category?.name ?? "Guide",
      author: post.author?.name ?? "FiveM Coach",
      readingTime: opinlyReadingTime(post.content) ?? 4,
    })
  );
}

function buildOpinlyMetadata(post: OpinlyFullPost, locale: Locale): Metadata {
  const url = localeUrl(locale, `/blog/${post.slug}`);
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.description;
  const og = opinlyCover(post);

  return {
    title: `${title} | FiveM Coach`,
    description,
    ...(post.author ? { authors: [{ name: post.author.name }] } : {}),
    alternates: pageAlternates(locale, `/blog/${post.slug}`),
    openGraph: {
      title,
      description,
      url,
      type: "article",
      publishedTime: post.firstPublishedAt,
      modifiedTime: post.modifiedAt,
      ...(post.author ? { authors: [post.author.name] } : {}),
      tags: post.tags.map((t) => t.name),
      siteName: "FiveM Coach",
      images: [{ url: og, width: 1200, height: 630, alt: post.title }],
      locale: LOCALE_META[locale].intlLocale,
    },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

function buildOpinlyJsonLd(post: OpinlyFullPost, locale: Locale) {
  const url = localeUrl(locale, `/blog/${post.slug}`);
  const blogUrl = localeUrl(locale, "/blog");

  const blogPosting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.description,
    datePublished: post.firstPublishedAt,
    dateModified: post.modifiedAt,
    url,
    mainEntityOfPage: url,
    image: opinlyCover(post),
    ...(post.author
      ? {
          author: {
            "@type": "Person",
            name: post.author.name,
            url: localeUrl(locale, `/blog/authors/${post.author.slug}`),
          },
        }
      : {}),
    publisher: publisherRef(),
    ...(post.tags.length ? { keywords: post.tags.map((t) => t.name).join(", ") } : {}),
    ...(post.category ? { articleSection: post.category.name } : {}),
    inLanguage: LOCALE_META[locale].intlLocale,
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: localeUrl(locale, "") },
      { "@type": "ListItem", position: 2, name: "Blog", item: blogUrl },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  const faqs = (post.faqs ?? []).filter((f) => f.question && f.answer);
  const faqPage =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  return faqPage ? [blogPosting, breadcrumb, faqPage] : [blogPosting, breadcrumb];
}

async function opinlyRelated(post: OpinlyFullPost): Promise<OpinlyRelatedItem[]> {
  const list = await fetchOpinlyPosts({
    limit: 4,
    ...(post.category ? { category: post.category.slug } : {}),
  });
  return (list?.data ?? [])
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3)
    .map((p) => ({ slug: p.slug, title: p.title, meta: p.category?.name ?? "Guide" }));
}

function ctaCopy(type: BlogPost["ctaType"]) {
  if (type === "fit-check") {
    return {
      title: "Not sure which path fits?",
      body: "Answer a few questions about your goal, framework, and experience. We point you at the lowest-friction path before you buy anything.",
      href: "/quiz",
      label: "Find your path",
    };
  }

  if (type === "membership") {
    return {
      title: "Want the system behind this?",
      body: "Use FiveM Coach by Quasar for courses, checklists, and community support after you know your next move.",
      href: "/#pricing",
      label: "Compare support levels",
    };
  }

  return {
    title: "Want a Server X-Ray Audit for your server?",
    body: "Send your stack, scripts, hosting, screenshots, and biggest blocker. We return a written priority order in 24-48 hours.",
    href: "/audit",
    label: "Start Server X-Ray",
  };
}

// Author-entered related slugs may point anywhere; resolve them against
// public DB articles + the static registry and silently drop the rest.
async function resolveRelated(relatedSlugsJson: string): Promise<RelatedItem[]> {
  let candidates: string[] = [];
  try {
    const parsed: unknown = JSON.parse(relatedSlugsJson);
    if (Array.isArray(parsed)) {
      candidates = parsed
        .filter((s): s is string => typeof s === "string")
        .map((slug) => LEGACY_BLOG_SLUGS[slug] ?? slug)
        .filter((slug, index, all) => all.indexOf(slug) === index);
    }
  } catch {
    return [];
  }

  const dbRefs = await publicArticleRefs(candidates);
  const refBySlug = new Map(dbRefs.map((r) => [r.slug, r]));

  return candidates.flatMap((slug) => {
    const ref = refBySlug.get(slug);
    if (ref) return [{ slug, title: ref.title, meta: ref.category || "Guide" }];
    const staticPost = getPostBySlug(slug);
    if (staticPost) return [{ slug, title: staticPost.title, meta: staticPost.category }];
    return [];
  });
}

/** Registry posts sorted newest-first (the canonical reading order). */
function sortedRegistryPosts(): BlogPost[] {
  return [...POSTS].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
}

/** Same-category related posts first, padded with the most recent others. */
function relatedRegistryPosts(post: BlogPost, count: number): BlogPost[] {
  const others = sortedRegistryPosts().filter((p) => p.slug !== post.slug);
  const sameCategory = others.filter((p) => p.category === post.category);
  const rest = others.filter((p) => p.category !== post.category);
  return [...sameCategory, ...rest].slice(0, count);
}

export default async function BlogPostPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) notFound();

  const post = getPostBySlug(slug);
  if (!post) {
    const article = await publishedArticleBySlug(slug);
    if (!article) {
      const opinly = await fetchOpinlyPost(slug);
      if (!opinly) notFound();

      const related = await opinlyRelated(opinly);
      const jsonLd = buildOpinlyJsonLd(opinly, rawLocale);
      const url = localeUrl(rawLocale, `/blog/${opinly.slug}`);

      return (
        <>
          {jsonLd.map((schema, index) => (
            <script
              key={index}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
            />
          ))}
          <OpinlyArticle post={opinly} locale={rawLocale} url={url} related={related} />
        </>
      );
    }

    // Neighbors + same-category fallback related, both within the DB source.
    const staticSlugs = new Set(POSTS.map((post) => post.slug));
    const legacySlugs = new Set(Object.keys(LEGACY_BLOG_SLUGS));
    const cards = (await publishedArticleCards()).filter(
      (card) => !staticSlugs.has(card.slug) && !legacySlugs.has(card.slug),
    );
    const idx = cards.findIndex((c) => c.slug === article.slug);
    const newer = idx > 0 ? cards[idx - 1] : null;
    const older = idx >= 0 && idx < cards.length - 1 ? cards[idx + 1] : null;
    const curated = await resolveRelated(article.relatedSlugsJson);
    const related =
      curated.length > 0
        ? curated
        : cards
            .filter((c) => c.slug !== article.slug && c.category === article.category)
            .slice(0, 4)
            .map((c) => ({ slug: c.slug, title: c.title, meta: c.category || "Guide" }));

    return (
      <div className={blogFontVars}>
        <ViewPing slug={article.slug} />
        <DbArticle
          article={article}
          locale={rawLocale}
          related={related}
          prev={older ? { slug: older.slug, title: older.title } : null}
          next={newer ? { slug: newer.slug, title: newer.title } : null}
        />
      </div>
    );
  }

  const jsonLd = buildPostJsonLd(post, rawLocale);
  const cta = ctaCopy(post.ctaType);
  const url = `${SITE_URL}${postPath(rawLocale, post)}`;

  // Inject heading anchors + collect the TOC from the static JSX body.
  const { node: bodyNode, headings } = processArticleBody(post.body());

  // Neighbors within the registry (stable: the registry ships with builds).
  const ordered = sortedRegistryPosts();
  const idx = ordered.findIndex((p) => p.slug === post.slug);
  const newer = idx > 0 ? ordered[idx - 1] : null;
  const older = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
  const prev: PrevNextRef | null = older ? { slug: older.slug, title: older.title } : null;
  const next: PrevNextRef | null = newer ? { slug: newer.slug, title: newer.title } : null;
  const related = relatedRegistryPosts(post, 3);

  const updatedAt = post.updatedAt;
  const showUpdated = Boolean(updatedAt && updatedAt !== post.publishedAt);

  return (
    <div className={`blog-os min-h-screen ${blogFontVars}`}>
      <ViewPing slug={post.slug} />
      {jsonLd.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <ReadProgress />
      <ZeroTrustOutboundTracker articleSlug={post.slug} locale={rawLocale} />

      <main id="main-content" className="pb-24">
        {/* centered article header (design: Blog OS, aurora wash) */}
        <header className="art-hero aurora">
          <div style={{ marginBottom: 20 }}>
            <Link href={`/${rawLocale}/blog`} className="bos-btn sm">
              All guides
            </Link>
          </div>
          <div className="kicker">
            <span className="bos-badge">{post.category}</span>
            <span>Guide · {post.readingTime} min read</span>
          </div>
          <h1>{post.title}</h1>
          <p className="dek">{post.description}</p>
          <div className="byline">
            <span className="author-chip">
              <span className="av" aria-hidden={!post.author.image}>
                {post.author.image ? (
                  <Image
                    src={post.author.image}
                    alt={post.author.name}
                    width={26}
                    height={26}
                  />
                ) : (
                  initials(post.author.name)
                )}
              </span>
              <Link href={`/${rawLocale}/about`} className="nm hover:underline">
                {post.author.name}
              </Link>
            </span>
            <span>·</span>
            <time dateTime={post.publishedAt}>Published {formatDate(post.publishedAt)}</time>
            {showUpdated && updatedAt && (
              <>
                <span>·</span>
                <time dateTime={updatedAt}>Updated {formatDate(updatedAt)}</time>
              </>
            )}
            {post.reviewedBy ? (
              <span className="rev-badge">Reviewed by {post.reviewedBy.name}</span>
            ) : null}
          </div>
        </header>

        {/* wide cover breakout (design: Blog OS) — mirrors the DB article
            template (DbArticle) so both blog systems render the hero image
            identically. Plain <img>: registry heroImages are local owned assets
            or remote r2 URLs, sized explicitly. */}
        {(() => {
          // Real heroImage when the post ships one; otherwise the branded /og
          // cover (same fallback DB posts use) so image-less registry posts get
          // a designed hero instead of a broken <img>.
          const heroSrc =
            post.heroImage ||
            ogCoverSocial({
              title: post.title,
              category: post.category,
              author: post.author.name,
              readingTime: post.readingTime,
            });
          return (
            <div className="art-cover">
              {/* eslint-disable-next-line @next/next/no-img-element -- registry/remote/OG URLs, explicit dims */}
              <img
                src={heroSrc}
                alt={post.title}
                width={1200}
                height={525}
                loading="lazy"
                decoding="async"
              />
            </div>
          );
        })()}

        {/* body grid: toc rail | 712px serif measure | spacer */}
        <div className="art-grid">
          <TocRail headings={headings} shareUrl={url} shareTitle={post.title} />

          <article>
            {/* GEO answer-first (audit 2026-07-12): every post already carries a
                crafted 1-3 sentence AI-retrieval answer (aiAnswerTarget) that was
                metadata-only — render it as the opening block so crawlers and AI
                engines get the extractable answer BEFORE the narrative, matching
                the /learn "Quick answer" template. BlogPosting.speakable points
                at this selector. */}
            {post.aiAnswerTarget && (
              <div className="blk-callout info art-quick-answer">
                <div style={{ minWidth: 0 }}>
                  <div className="ttl">Quick answer</div>
                  <p style={{ margin: 0 }}>{post.aiAnswerTarget}</p>
                </div>
              </div>
            )}

            {/* inline TOC, shown only below the rail breakpoint (1040px) */}
            {headings.length > 0 && (
              <details className="toc-inline">
                <summary>On this page</summary>
                <nav>
                  {headings.map((h) => (
                    <a key={h.id} href={`#${h.id}`} className={h.level === 3 ? "lvl3" : undefined}>
                      {h.text}
                    </a>
                  ))}
                </nav>
              </details>
            )}

            <div className="article-body">{bodyNode}</div>
            <CodeCopy />

            {post.evidenceNotes?.length ? (
              <div className="blk-callout info">
                <div style={{ minWidth: 0 }}>
                  <div className="ttl">Evidence notes</div>
                  <ul style={{ margin: 0, paddingLeft: "1.2em" }}>
                    {post.evidenceNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}

            {post.faq.length > 0 && (
              <section aria-label="Quick answers">
                <h2
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontSize: 21,
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: "var(--bos-ink)",
                    margin: "44px 0 0",
                  }}
                >
                  Quick answers
                </h2>
                <div className="blk-faq" style={{ marginTop: 14 }}>
                  {post.faq.map((f, i) => (
                    <details key={f.q} open={i === 0}>
                      <summary>{f.q}</summary>
                      <div className="a">{f.a}</div>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {/* conversion CTA — static border-beam card */}
            <div className="blk-cta beam">
              <h2>{cta.title}</h2>
              <p className="sub">{cta.body}</p>
              <div className="row">
                <Link href={normalizeHref(rawLocale, cta.href)} className="bos-btn primary">
                  {cta.label}
                </Link>
                {post.relatedLinks?.slice(0, 1).map((link) => (
                  <Link
                    key={link.href}
                    href={normalizeHref(rawLocale, link.href)}
                    className="bos-btn"
                    rel={link.rel}
                    target={link.target}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>

            <ShareRow url={url} title={post.title} />
            <PrevNext locale={rawLocale} prev={prev} next={next} />

            {/* author bio (E-E-A-T) */}
            <div className="author-card">
              <span className="avatar" aria-hidden={!post.author.image}>
                {post.author.image ? (
                  <Image
                    src={post.author.image}
                    alt={post.author.name}
                    width={56}
                    height={56}
                  />
                ) : (
                  initials(post.author.name)
                )}
              </span>
              <div>
                <div className="lbl">Written by</div>
                <div className="nm">
                  {post.author.name} <span>· {post.author.role}</span>
                </div>
                <div className="bio">
                  Part of the FiveM Coach by Quasar team. We help server owners launch, fix, grow,
                  and monetize stable RP cities.
                </div>
              </div>
            </div>
          </article>

          <div className="art-spacer" />
        </div>

        {/* related — same category first */}
        {related.length > 0 && (
          <section className="pub-wrap" style={{ marginTop: 56 }} aria-label="Related guides">
            <h2 className="related-head">Read this next</h2>
            <div className="related-grid cols3">
              {related.map((p) => (
                <Link key={p.slug} href={`/${rawLocale}/blog/${p.slug}`} className="related-card">
                  <div
                    className="meta"
                    style={{ marginBottom: 8, "--cat-h": categoryHue(p.category) } as CSSProperties}
                  >
                    <span className="cat">
                      <span className="dot" aria-hidden />
                      {p.category}
                    </span>
                    <span>·</span>
                    <span>{p.readingTime} min read</span>
                  </div>
                  <div className="t">{p.title}</div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* final newsletter CTA (712px measure, lead attributed to this guide) */}
        <section style={{ maxWidth: 712, margin: "44px auto 0", padding: "0 24px" }}>
          <div className="newsletter-band beam" style={{ padding: "36px 24px" }}>
            <span className="bos-badge">The Server Owner&apos;s Brief</span>
            <h2 style={{ fontSize: 23 }}>Want the next playbook in your inbox?</h2>
            <p className="pitch">
              One fix-order guide and one practical server tactic. No fluff, no spam.
            </p>
            <NewsletterForm articleSlug={post.slug} />
          </div>
        </section>
      </main>

      <StickyCta
        hook="Keep momentum: take the next step for your server."
        label={cta.label}
        href={normalizeHref(rawLocale, cta.href)}
      />
    </div>
  );
}

