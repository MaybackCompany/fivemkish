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
import { PUBLIC_NOINDEX_ROBOTS, SITE_URL, localeUrl, pageAlternates, pageRobots } from "@/lib/seo-meta";
import { FOUNDER_PROFILE, publisherRef } from "@/lib/brand";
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
import { blogEditorialImage } from "@/lib/blog-images";
import { processArticleBody } from "./article-body";
import {
  statisticsPublicationAllowsSlug,
  statisticsPublicationContractAllowsSlug,
} from "@/lib/statistics-contract";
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
import {
  type CanonicalRouteContext,
  resolveRouteDisposition,
} from "@/lib/public-routes";
import { serializeJsonLd } from "@/lib/jsonld";
import { LibreArticleShell } from "@/components/blog/LibreArticleShell";
import { CONTENT_EVIDENCE, contentAuthorityForSlug } from "@/lib/content-authority";
import {
  isLaunchApprovedArticleHref,
  isLaunchApprovedContent,
  launchReadyStaticPosts,
} from "@/lib/content-launch-policy";

// DB-authored articles resolve at request time; registry posts stay static.
export const dynamicParams = true;
// ISR: emit s-maxage so Cloudflare can edge-cache article HTML (revalidated
// hourly). No per-user data is rendered, so a shared cached page is correct.
export const revalidate = 3600;

interface Props {
  params: Promise<{ locale: string; slug: string }>;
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

async function publicDbArticleOrNull(slug: string) {
  // Static and Opinly posts remain readable when the database is absent or
  // temporarily unavailable. Unknown slugs continue to Opinly/404 resolution.
  return publishedArticleBySlug(slug).catch(() => null);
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

function postCanonicalUrl(locale: Locale, post: BlogPost): string {
  return post.canonicalPath
    ? `${SITE_URL}${postPath(locale, post)}`
    : pageAlternates(locale, `/blog/${post.slug}`).canonical;
}

function contentLocaleForPath(locale: Locale, path: string): Locale {
  return pageAlternates(locale, path).canonical === localeUrl(locale, path)
    ? locale
    : DEFAULT_LOCALE;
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

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function withheldArticleMetadata(locale: Locale, slug: string): Metadata {
  return {
    title: "Editorial review | FiveM Coach",
    description:
      "This draft is withheld while its sources, claims, and internal links complete editorial review.",
    alternates: pageAlternates(locale, `/blog/${slug}`),
    robots: PUBLIC_NOINDEX_ROBOTS,
  };
}

function WithheldArticleNotice({ locale }: { locale: Locale }) {
  return (
    <main id="main-content" className="min-h-screen bg-background px-6 py-24 text-foreground">
      <section className="mx-auto max-w-3xl rounded-3xl border border-border bg-card p-8 shadow-sm sm:p-12">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent">
          Editorial review
        </p>
        <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
          This article is under editorial review.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
          Its draft is withheld until its sources, claims, and internal links pass the FiveMCoach
          publication gate.
        </p>
        <Link
          href={`${localePathPrefix(locale)}/blog`}
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground"
        >
          Browse reviewed FiveM guides
        </Link>
      </section>
    </main>
  );
}

export function generateStaticParams() {
  return LOCALES.flatMap((locale) =>
    getAllPostSlugs().map((slug) => ({ locale, slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  if (!statisticsPublicationContractAllowsSlug(slug)) notFound();
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const post = getPostBySlug(slug);
  // The reserved statistics asset is DB-artifact backed. A static registry
  // post cannot bypass its reviewed content digest.
  if (post && !statisticsPublicationAllowsSlug(slug)) notFound();
  if (post && !isLaunchApprovedContent({ source: "static", slug: post.slug })) {
    return withheldArticleMetadata(locale, slug);
  }
  if (!post) {
    const article = await publicDbArticleOrNull(slug);
    // notFound() here (not a "Not found" title): with blocking render for
    // crawlers (next.config htmlLimitedBots) this resolves before any bytes
    // stream, so bots get a real HTTP 404 instead of a 200 soft-404 shell.
    if (!article) {
      // Third source: Opinly-published posts (static registry and DB win on
      // slug collision, matching the existing static-first rule).
      const opinly = await fetchOpinlyPost(slug);
      if (!opinly) notFound();
      if (!isLaunchApprovedContent({
        source: "opinly",
        slug: opinly.slug,
        qualityAdapterApproved: false,
      })) {
        return withheldArticleMetadata(locale, slug);
      }
      return buildOpinlyMetadata(opinly, locale);
    }
    if (!isLaunchApprovedContent({ source: "database", article })) {
      return withheldArticleMetadata(locale, slug);
    }
    // Blog OS settings drive the title template and the OG/description
    // fallbacks, so the admin Settings screen actually steers the public SEO.
    const settings = await blogSettings();
    const path = `/blog/${article.slug}`;
    const alternates = pageAlternates(locale, path);
    const url = article.canonicalUrl || alternates.canonical;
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
    return {
      title: settings.titleTemplate.replace("%s", article.metaTitle || article.title),
      description: article.metaDescription || settings.descriptionTemplate || undefined,
      authors: [{ name: article.authorName }],
      alternates: article.canonicalUrl
        ? { ...alternates, canonical: article.canonicalUrl }
        : alternates,
      robots: !isLaunchApprovedContent({ source: "database", article })
        ? PUBLIC_NOINDEX_ROBOTS
        : pageRobots(locale, path),
      openGraph: {
        title: article.metaTitle || article.title,
        description: article.metaDescription,
        url,
        type: "article",
        siteName: "FiveM Coach",
        images: [{ url: og, width: 1200, height: 630, alt: article.title }],
        locale: LOCALE_META[contentLocaleForPath(locale, path)].intlLocale,
      },
      twitter: { card: "summary_large_image", title: article.metaTitle || article.title, description: article.metaDescription, images: [og] },
    };
  }

  const path = `/blog/${post.slug}`;
  const alternates = pageAlternates(locale, path);
  const url = postCanonicalUrl(locale, post);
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
    // This previously forced `canonical: url`, where url = SITE_URL + a raw
    // locale path. That made every
    // static post SELF-CANONICAL in whatever locale was requested, on a path
    // not registered in LOCALIZED_PATHS — overwriting the en-consolidation
    // pageAlternates had computed one token earlier, and contradicting the DB
    // article branch above, which consolidates to the bare English URL.
    //
    // Nothing had caught fire only because two masks hid it: the [locale]
    // layout noindexes non-en, and the proxy 308s crawlers off non-en
    // prefixes. Both are UA-gated or layout-level; neither is a canonical
    // signal, and this workstream is in the business of relaxing exactly those.
    //
    // Cost of the fix: zero traffic (the non-en variants are noindexed today,
    // so nothing is de-indexed). Benefit: blog equity consolidates on
    // /blog/<slug>, which is where every backlink now consolidates, and the
    // blog becomes registerable later without a canonical migration.
    alternates: post.canonicalPath
      ? { ...alternates, canonical: url }
      : alternates,
    robots: isLaunchApprovedContent({ source: "static", slug: post.slug })
      ? pageRobots(locale, path)
      : PUBLIC_NOINDEX_ROBOTS,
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
      locale: LOCALE_META[contentLocaleForPath(locale, path)].intlLocale,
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
  const path = `/blog/${post.slug}`;
  const url = postCanonicalUrl(locale, post);
  const blogUrl = pageAlternates(locale, "/blog").canonical;

  const authority = contentAuthorityForSlug(post.slug);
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
            "@id": FOUNDER_PROFILE.id,
            name: FOUNDER_PROFILE.name,
            jobTitle: FOUNDER_PROFILE.role,
            url: FOUNDER_PROFILE.url,
          }
        : {
            "@type": "Person",
            name: post.author.name,
            jobTitle: post.author.role,
            url: post.author.url,
          },
    reviewedBy: authority
      ? {
          "@type": "Person",
          "@id": FOUNDER_PROFILE.id,
          name: FOUNDER_PROFILE.name,
          jobTitle: FOUNDER_PROFILE.role,
          url: FOUNDER_PROFILE.url,
        }
      : post.reviewedBy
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
    inLanguage: LOCALE_META[contentLocaleForPath(locale, path)].intlLocale,
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: pageAlternates(locale, "/").canonical },
      { "@type": "ListItem", position: 2, name: "Blog", item: blogUrl },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  return [blogPosting, breadcrumb];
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
  const path = `/blog/${post.slug}`;
  const alternates = pageAlternates(locale, path);
  const url = alternates.canonical;
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.description;
  const og = opinlyCover(post);

  return {
    title: `${title} | FiveM Coach`,
    description,
    ...(post.author ? { authors: [{ name: post.author.name }] } : {}),
    alternates,
    robots: isLaunchApprovedContent({
      source: "opinly",
      slug: post.slug,
      qualityAdapterApproved: false,
    })
      ? pageRobots(locale, path)
      : PUBLIC_NOINDEX_ROBOTS,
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
      locale: LOCALE_META[contentLocaleForPath(locale, path)].intlLocale,
    },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

function buildOpinlyJsonLd(post: OpinlyFullPost, locale: Locale) {
  const path = `/blog/${post.slug}`;
  const url = pageAlternates(locale, path).canonical;
  const blogUrl = pageAlternates(locale, "/blog").canonical;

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
            url: pageAlternates(locale, `/blog/authors/${post.author.slug}`).canonical,
          },
        }
      : {}),
    publisher: publisherRef(),
    ...(post.tags.length ? { keywords: post.tags.map((t) => t.name).join(", ") } : {}),
    ...(post.category ? { articleSection: post.category.name } : {}),
    inLanguage: LOCALE_META[contentLocaleForPath(locale, path)].intlLocale,
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: pageAlternates(locale, "/").canonical },
      { "@type": "ListItem", position: 2, name: "Blog", item: blogUrl },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  return [blogPosting, breadcrumb];
}

async function opinlyRelated(post: OpinlyFullPost): Promise<OpinlyRelatedItem[]> {
  const list = await fetchOpinlyPosts({
    limit: 4,
    ...(post.category ? { category: post.category.slug } : {}),
  });
  return (list?.data ?? [])
    .filter(
      (p) =>
        p.slug !== post.slug &&
        isLaunchApprovedContent({
          source: "opinly",
          slug: p.slug,
          qualityAdapterApproved: false,
        }) && isCanonicalBlogSlug(p.slug, "approved-dynamic-blog"),
    )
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
      body: "Use FiveMCoach for courses, checklists, and community support after you know your next move.",
      href: "/plans",
      label: "Compare support levels",
    };
  }

  return {
    title: "Want to see the review format?",
    body: "Open the complete illustrative server audit to see how project context becomes a prioritized fix order before choosing support.",
    href: "/sample-audit",
    label: "View the sample audit",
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
        .flatMap((slug) => {
          const resolution = resolveRouteDisposition(`/blog/${slug}`);
          if (resolution.disposition === "index") return [slug];
          const target = resolution.redirectTarget?.match(/^\/blog\/([^/]+)$/)?.[1];
          if (target) return [target];
          return resolution.disposition === "noindex" ? [slug] : [];
        })
        .filter((slug, index, all) => all.indexOf(slug) === index);
    }
  } catch {
    return [];
  }

  const dbRefs = await publicArticleRefs(candidates).catch(() => []);
  const refBySlug = new Map(dbRefs.map((r) => [r.slug, r]));

  return candidates.flatMap((slug) => {
    const staticPost = getPostBySlug(slug);
    if (
      staticPost &&
      isLaunchApprovedContent({ source: "static", slug: staticPost.slug })
    ) {
      return [{ slug, title: staticPost.title, meta: staticPost.category }];
    }
    const ref = refBySlug.get(slug);
    if (ref && isCanonicalBlogSlug(slug, "approved-dynamic-blog")) {
      return [{ slug, title: ref.title, meta: ref.category || "Guide" }];
    }
    return [];
  });
}

/** Registry posts sorted newest-first (the canonical reading order). */
function sortedRegistryPosts(): BlogPost[] {
  return launchReadyStaticPosts(POSTS).filter(
    (post) => isCanonicalBlogSlug(post.slug),
  ).sort(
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
  if (!statisticsPublicationContractAllowsSlug(slug)) notFound();

  const post = getPostBySlug(slug);
  if (post && !statisticsPublicationAllowsSlug(slug)) notFound();
  if (post && !isLaunchApprovedContent({ source: "static", slug: post.slug })) {
    return <WithheldArticleNotice locale={rawLocale} />;
  }
  if (!post) {
    const article = await publicDbArticleOrNull(slug);
    if (!article) {
      const opinly = await fetchOpinlyPost(slug);
      if (!opinly) notFound();
      if (!isLaunchApprovedContent({
        source: "opinly",
        slug: opinly.slug,
        qualityAdapterApproved: false,
      })) {
        return <WithheldArticleNotice locale={rawLocale} />;
      }

      const related = await opinlyRelated(opinly);
      const jsonLd = buildOpinlyJsonLd(opinly, rawLocale);
      const url = pageAlternates(rawLocale, `/blog/${opinly.slug}`).canonical;

      return (
        <>
          {jsonLd.map((schema, index) => (
            <script
              key={index}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
            />
          ))}
          <OpinlyArticle
            post={opinly}
            locale={rawLocale}
            url={url}
            related={related}
            approvedDynamicSlugs={new Set(related.map((item) => item.slug))}
          />
        </>
      );
    }

    if (!isLaunchApprovedContent({ source: "database", article })) {
      return <WithheldArticleNotice locale={rawLocale} />;
    }

    // Neighbors + same-category fallback related, both within the DB source.
    const staticSlugs = new Set(POSTS.map((post) => post.slug));
    const cards = (await publishedArticleCards().catch(() => [])).filter(
      (card) =>
        !staticSlugs.has(card.slug) &&
        isCanonicalBlogSlug(card.slug, "approved-dynamic-blog"),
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
          approvedDynamicSlugs={new Set(cards.map((card) => card.slug))}
        />
      </div>
    );
  }

  const jsonLd = buildPostJsonLd(post, rawLocale);
  const cta = ctaCopy(post.ctaType);
  const url = postCanonicalUrl(rawLocale, post);

  const approvedDynamicSlugs = new Set(
    (await publishedArticleCards().catch(() => []))
      .filter((card) => !getPostBySlug(card.slug))
      .filter(
        (card) =>
          isCanonicalBlogSlug(card.slug, "approved-dynamic-blog"),
      )
      .map((card) => card.slug),
  );
  // Inject heading anchors + collect the TOC from the static JSX body.
  const { node: bodyNode, headings } = processArticleBody(
    post.body(),
    approvedDynamicSlugs,
  );

  // Neighbors within the registry (stable: the registry ships with builds).
  const ordered = sortedRegistryPosts();
  const idx = ordered.findIndex((p) => p.slug === post.slug);
  const newer = idx > 0 ? ordered[idx - 1] : null;
  const older = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
  const prev: PrevNextRef | null = older ? { slug: older.slug, title: older.title } : null;
  const next: PrevNextRef | null = newer ? { slug: newer.slug, title: newer.title } : null;
  const authority = contentAuthorityForSlug(post.slug);
  const authorityRelated = authority?.siblingPaths
    .map((path) => getPostBySlug(path.slice("/blog/".length)))
    .filter(
      (item): item is BlogPost =>
        Boolean(
          item &&
            isLaunchApprovedContent({ source: "static", slug: item.slug }) &&
            isCanonicalBlogSlug(item.slug),
        ),
    );
  const related = authorityRelated?.length === 2
    ? authorityRelated
    : relatedRegistryPosts(post, 3);

  const heroSrc = blogEditorialImage({ image: post.heroImage, slug: post.slug, category: post.category });

  return (
    <div className={`blog-os libre-article-page min-h-screen ${blogFontVars}`}>
      <ViewPing slug={post.slug} />
      {jsonLd.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}
      <ReadProgress />
      <ZeroTrustOutboundTracker articleSlug={post.slug} locale={rawLocale} />

      <LibreArticleShell
        locale={rawLocale}
        title={post.title}
        description={post.description}
        category={post.category}
        readingTime={post.readingTime}
        publishedAt={post.publishedAt}
        updatedAt={post.updatedAt}
        authors={[
          {
            name: post.author.name,
            href: `${localePathPrefix(rawLocale)}/authors/kishi`,
            image: post.author.image,
          },
        ]}
        reviewedBy={authority ? FOUNDER_PROFILE.name : post.reviewedBy?.name}
        cover={heroSrc}
        coverAlt={post.title}
        rail={<TocRail headings={headings} shareUrl={url} shareTitle={post.title} />}
      >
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
              <div id="evidence-notes" className="blk-callout info">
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

            {authority ? (
              <aside
                className="blk-callout info"
                aria-label="Method and limitations"
                data-primary-intent={authority.primaryIntent}
                data-audience={authority.audience}
                data-evidence-ids={authority.evidenceIds.join(" ")}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="ttl">Method and limitations</div>
                  <p>{authority.limitation}</p>
                  <p>
                    <strong>Sources and method boundaries:</strong>{" "}
                    {authority.evidenceIds.map((evidenceId, evidenceIndex) => {
                      const evidence = CONTENT_EVIDENCE[evidenceId];
                      return (
                        <span key={evidenceId}>
                          {evidenceIndex > 0 ? "; " : null}
                          {evidence.sourceUrls.map((sourceUrl, sourceIndex) => {
                            const label = sourceIndex === 0
                              ? evidence.label
                              : `${evidence.label} ${sourceIndex + 1}`;
                            return (
                              <span key={sourceUrl}>
                                {sourceIndex > 0 ? ", " : null}
                                {sourceUrl.startsWith("http") ? (
                                  <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{label}</a>
                                ) : (
                                  <Link href={normalizeHref(rawLocale, sourceUrl)}>{label}</Link>
                                )}
                              </span>
                            );
                          })}
                          {" — "}{evidence.claimScope}
                        </span>
                      );
                    })}
                  </p>
                  <p style={{ marginBottom: 0 }}>
                    {authority.pillarPath !== `/blog/${post.slug}` ? (
                      <>
                        <Link href={normalizeHref(rawLocale, authority.pillarPath)}>Read the cluster guide</Link>{" · "}
                      </>
                    ) : null}
                    <Link href={normalizeHref(rawLocale, authority.nextLearningPath)}>Continue in FiveM School</Link>{" · "}
                    <Link href={normalizeHref(rawLocale, authority.commercialPath)}>Choose the appropriate support level</Link>
                    {authority.spokePaths.map((spokePath) => (
                      <span key={spokePath}>
                        {" · "}<Link href={normalizeHref(rawLocale, spokePath)}>Read the related cluster guide</Link>
                      </span>
                    ))}
                  </p>
                </div>
              </aside>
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
                {post.relatedLinks
                  ?.filter((link) => isLaunchApprovedArticleHref(link.href))
                  .slice(0, 1)
                  .map((link) => (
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
                  {post.author.name === FOUNDER_PROFILE.name
                    ? FOUNDER_PROFILE.bio
                    : "A FiveMCoach contributor responsible for this guide's visible content."}
                </div>
              </div>
            </div>

        {/* related — same category first */}
        {related.length > 0 && (
          <section className="libre-article-two__related" aria-label="Related guides">
            <h2 className="related-head">Read this next</h2>
            <div className="related-grid cols3">
              {related.map((p) => (
                <Link key={p.slug} href={`${localePathPrefix(rawLocale)}/blog/${p.slug}`} className="related-card">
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
        <section className="libre-article-two__newsletter">
          <div className="newsletter-band beam" style={{ padding: "36px 24px" }}>
            <span className="bos-badge">The FiveM Builder Brief</span>
            <h2 style={{ fontSize: 23 }}>Want one useful FiveM decision in your inbox?</h2>
            <p className="pitch">
              One practical problem, one clearer decision, and one actionable next step. No filler.
            </p>
            <NewsletterForm articleSlug={post.slug} />
          </div>
        </section>
      </LibreArticleShell>

      <StickyCta
        hook="Keep momentum: take the next step for your server."
        label={cta.label}
        href={normalizeHref(rawLocale, cta.href)}
      />
    </div>
  );
}
