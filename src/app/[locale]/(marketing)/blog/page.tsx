import "./blog-os.css";

import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { POSTS } from "@/content/blog/posts";
import { publishedArticleCards, type PublicArticleCard } from "@/lib/blog-public";
import { localePathPrefix, DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from "@/i18n/config";
import { DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { BlogIndexClient, type IndexCard } from "./BlogIndexClient";
import { TOPIC_CLUSTERS, clusterCounts } from "./blog-clusters";
import { categoryHue } from "./category-hue";
import { NewsletterForm } from "./NewsletterForm";
import { blogFontVars } from "@/lib/blog-fonts";
import { ogCover } from "@/lib/blog-og";
import { fetchOpinlyPosts, opinlyImageUrl, type OpinlyListPost } from "@/lib/opinly";
import { LEGACY_BLOG_SLUGS } from "@/lib/legacy-redirects";

// force-dynamic (was force-static + revalidate 3600): the ISR variant let
// Cloudflare cache this URL's RSC/flight response and serve it as a broken
// text/x-component body to everyone (poisoned /en/blog, 2026-07-12). Rendering
// per-request makes the response no-store so CF never caches the flight variant.
// Revert to ISR once a Cloudflare Cache Rule "bypass cache when header RSC is
// present" is in place (owner task) — that keeps edge caching AND prevents this.
export const dynamic = "force-dynamic";

interface BlogPageProps {
  params: Promise<{ locale: string }>;
  // Opinly cursor pagination (?cursor=...). Cursor pages render the next page
  // of Opinly posts only and are noindex (canonical stays /blog).
  searchParams: Promise<{ cursor?: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatViews(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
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

// Coverage marquee cards (honest topic strip, not fabricated testimonials).
// Each links to the pillar guide for that topic so the strip is navigation, not
// decoration. No em dashes (project + skill rule).
const COVERAGE: { topic: string; tag: string; line: string; path: string }[] = [
  { topic: "Monetization", tag: "Tebex & VIP", line: "Price perks players actually want, without sliding into pay-to-win.", path: "/blog/fivem-monetization-rules" },
  { topic: "Retention", tag: "Player loyalty", line: "Turn first-night visitors into regulars with onboarding that respects their time.", path: "/blog/how-to-advertise-fivem-server" },
  { topic: "Optimization", tag: "server.cfg", line: "Fix the resource hogs and OneSync settings that quietly cap your player count.", path: "/blog/fivem-server-cfg-performance-checklist" },
  { topic: "Frameworks", tag: "QBCore · ESX · QBox", line: "Pick the stack that fits your build instead of the one a YouTube video sold you.", path: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
  { topic: "Launch", tag: "Go-live", line: "A fix-order checklist so launch day is boring, in the good way.", path: "/blog/fivem-server-fix-order-before-buying-scripts" },
  { topic: "Growth", tag: "Discord", line: "Channel structure and funnels that move people from lurking to playing.", path: "/blog/how-to-advertise-fivem-server" },
];

export async function generateMetadata({ params, searchParams }: BlogPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const { cursor } = await searchParams;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const url = localeUrl(locale, "/blog");
  const title = "FiveM Blog: Server Fixes, Frameworks and Growth | FiveM Coach";
  const description =
    "FiveM guides that fix real problems: QBCore, QBox and ESX compatibility, server.cfg tuning, Tebex setup and player growth, written by the Quasar team.";

  return {
    title,
    description,
    alternates: pageAlternates(locale, "/blog"),
    // Opinly cursor pages are thin paginated views; keep them out of the index
    // while the canonical /blog carries the crawlable card set.
    ...(cursor ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "FiveM Coach",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(title),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

function buildBlogListJsonLd(locale: Locale, dbArticles: PublicArticleCard[]) {
  const url = localeUrl(locale, "/blog");

  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "FiveM Coach Blog",
    url,
    description:
      "FiveM server audit, framework, script compatibility, Tebex, server.cfg, and Discord setup guides from the FiveM Coach team.",
    publisher: publisherRef(),
    blogPost: [
      ...dbArticles.map((a) => ({
        "@type": "BlogPosting",
        headline: a.title,
        url: localeUrl(locale, `/blog/${a.slug}`),
        ...(a.publishedAt ? { datePublished: a.publishedAt.toISOString() } : {}),
      })),
      ...POSTS.map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt ?? post.publishedAt,
        url: localeUrl(locale, `/blog/${post.slug}`),
        author: { "@type": "Person", name: post.author.name, url: post.author.url },
      })),
    ],
  };
}

function opinlyCard(p: OpinlyListPost): IndexCard {
  const category = p.category?.name ?? "Guide";
  const author = p.author?.name ?? "FiveM Coach";
  return {
    slug: p.slug,
    title: p.title,
    excerpt: p.description,
    category,
    // Opinly list posts carry no body, so no honest reading time exists;
    // cards render without the "min read" chip.
    readingTime: null,
    date: p.firstPublishedAt,
    author,
    heroImage:
      opinlyImageUrl(p.image?.fileKey) ||
      ogCover({ title: p.title, category, author, readingTime: 4 }),
  };
}

export default async function BlogPage({ params, searchParams }: BlogPageProps) {
  const { locale: rawLocale } = await params;
  const { cursor } = await searchParams;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  // Static-first slug ownership matches the article resolver and sitemap. A
  // republished DB row must not create a second card or BlogPosting node.
  const staticSlugs = new Set(POSTS.map((post) => post.slug));
  const legacySlugs = new Set(Object.keys(LEGACY_BLOG_SLUGS));
  const dbArticles = (await publishedArticleCards()).filter(
    (article) => !staticSlugs.has(article.slug) && !legacySlugs.has(article.slug),
  );
  const jsonLd = buildBlogListJsonLd(locale, dbArticles);

  // Opinly-published posts join the unified list. Cursor pages page through
  // the Opinly source only (registry + DB posts have no cursor concept).
  const opinlyPage = await fetchOpinlyPosts({ limit: 12, ...(cursor ? { cursor } : {}) });

  // Unified card list: admin-authored + legacy code-registry posts, sorted by
  // publish date desc. The newest entry overall becomes the featured card.
  const cards: IndexCard[] = [
    ...dbArticles.map((a) => {
      const category = a.category || a.cluster;
      const author = "FiveM Coach";
      return {
        slug: a.slug,
        title: a.title,
        excerpt: a.excerpt,
        category,
        readingTime: a.readingTime,
        date: a.publishedAt ? a.publishedAt.toISOString() : null,
        author,
        heroImage: a.heroImage || ogCover({ title: a.title, category, author, readingTime: a.readingTime }),
      };
    }),
    ...POSTS.map((post) => ({
      slug: post.slug,
      title: post.title,
      excerpt: post.description,
      category: post.category,
      readingTime: post.readingTime,
      date: post.publishedAt,
      author: post.author.name,
      // Real per-post cover when set, else the branded generated title card.
      // (Mirrors the DB branch above; previously this always used the generated
      // card and silently ignored post.heroImage.)
      heroImage:
        post.heroImage ||
        ogCover({
          title: post.title,
          category: post.category,
          author: post.author.name,
          readingTime: post.readingTime,
        }),
    })),
  ].sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0));

  // Static registry + DB win on slug collision (static-first rule), so an
  // Opinly post under an already-used slug never renders a duplicate card.
  const existingSlugs = new Set(cards.map((c) => c.slug));
  const opinlyCards = (opinlyPage?.data ?? [])
    .filter((p) => !existingSlugs.has(p.slug))
    .map(opinlyCard);

  const allCards = cursor
    ? opinlyCards
    : [...cards, ...opinlyCards].sort(
        (a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0),
      );

  const featured = cursor ? undefined : allCards[0];
  const rest = cursor ? allCards : allCards.slice(1);

  // Topic-hub counts: how many published guides sit under each cluster. Drives
  // the "Browse by topic" cards below (hub-and-spoke internal links to pillars).
  const counts = clusterCounts(allCards.map((c) => c.category));

  // Real per-article counters only; the strip stays hidden until at least 3
  // DB articles have organic views.
  const withViews = dbArticles.filter((a) => a.viewCount > 0);
  const trending =
    withViews.length >= 3
      ? [...withViews].sort((a, b) => b.viewCount - a.viewCount).slice(0, 4)
      : [];

  return (
    <div className={`blog-os min-h-screen ${blogFontVars}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main id="main-content" className="pb-20">
        {/* hero + featured inside the aurora header (design: Blog OS public-home) */}
        <header
          className="aurora"
          style={{ borderBottom: "1px solid var(--bos-border-soft)", paddingBottom: 48, marginBottom: 44 }}
        >
          <div className="idx-hero">
            <span className="bos-badge">The FiveM server operator&apos;s blog</span>
            <h1>
              Fix-order guides for <span className="gradient-text">cleaner FiveM decisions</span>.
            </h1>
            <p>
              Audit a stack, pick a framework, review scripts, prepare Tebex, and launch
              without buying blind. Written by the team behind Quasar Store.
            </p>
          </div>

          {/* featured = newest entry overall */}
          {featured && (
            <div className="pub-wrap">
              <Link href={`${localePathPrefix(locale)}/blog/${featured.slug}`} className="feat-card" style={{ "--cat-h": categoryHue(featured.category) } as CSSProperties}>
                <div className="feat-cover">
                  {featured.heroImage ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote/admin URLs, plain img with explicit dims
                    <img
                      src={featured.heroImage}
                      alt={featured.title}
                      width={1200}
                      height={750}
                      loading="eager"
                      decoding="async"
                    />
                  ) : (
                    <div className="cover-ph" aria-hidden="true">
                      <span>{featured.category}</span>
                    </div>
                  )}
                </div>
                <div className="feat-body">
                  <div className="meta">
                    <span className="bos-badge">Featured</span>
                    <span
                      className="cat"
                      style={{ "--cat-h": categoryHue(featured.category) } as CSSProperties}
                    >
                      <span className="dot" aria-hidden="true" />
                      {featured.category}
                    </span>
                    {featured.readingTime !== null && (
                      <>
                        <span>·</span>
                        <span>{featured.readingTime} min read</span>
                      </>
                    )}
                  </div>
                  <h3>{featured.title}</h3>
                  <p className="ex">{featured.excerpt}</p>
                  <div className="meta">
                    <span className="author-chip">
                      <span className="av" aria-hidden="true">
                        {initials(featured.author)}
                      </span>
                      <span className="nm">{featured.author}</span>
                    </span>
                    {featured.date && (
                      <>
                        <span>·</span>
                        <span>Updated {formatDate(featured.date)}</span>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            </div>
          )}
        </header>

        {/* Browse by topic: the hub. Each card points at the strongest pillar
            guide for that topic with a descriptive anchor, so the index links
            deep into the catalogue instead of stranding 120+ posts in one grid. */}
        <section className="pub-wrap" style={{ marginBottom: 52 }} aria-label="Browse guides by topic">
          <h2 className="trend-head" style={{ marginBottom: 6 }}>Browse by topic</h2>
          <p style={{ color: "var(--bos-muted)", fontSize: 14, margin: "0 0 22px", maxWidth: 640 }}>
            Six decisions decide whether a FiveM server launches and grows. Start with the pillar guide for the one you are stuck on.
          </p>
          <div className="hub-grid">
            {TOPIC_CLUSTERS.map((cluster) => {
              const n = counts[cluster.key] ?? 0;
              return (
                <Link
                  key={cluster.key}
                  href={`${localePathPrefix(locale)}${cluster.pillarPath}`}
                  className="hub-card"
                >
                  <div className="hc-top">
                    <h3>{cluster.title}</h3>
                    {n > 0 && (
                      <span className="hc-count">{n} {n === 1 ? "guide" : "guides"}</span>
                    )}
                  </div>
                  <p className="hc-blurb">{cluster.blurb}</p>
                  <span className="hc-link">
                    {cluster.pillarAnchor}
                    <span className="arw" aria-hidden="true">→</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* trending (real view counters, hidden until they exist) */}
        {trending.length > 0 && (
          <section className="pub-wrap" style={{ marginBottom: 48 }} aria-label="Trending guides">
            <h2 className="trend-head">Trending this week</h2>
            <div className="trend-grid">
              {trending.map((a, i) => (
                <Link key={a.slug} href={`${localePathPrefix(locale)}/blog/${a.slug}`} className="trend-card">
                  <span className="rank" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>
                    <span className="t">{a.title}</span>
                    <span className="v">{formatViews(a.viewCount)} reads</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* tabs + grid (client-filtered, page stays static) */}
        {cursor && rest.length === 0 ? (
          <section className="pub-wrap" aria-label="No more posts">
            <p style={{ color: "var(--bos-muted)", fontSize: 15 }}>
              No more posts on this page.
            </p>
          </section>
        ) : (
          <BlogIndexClient cards={rest} locale={locale} />
        )}

        {/* Opinly cursor pagination */}
        {(cursor || (opinlyPage?.has_more && opinlyPage.next_cursor)) && (
          <nav
            className="pub-wrap"
            style={{ marginTop: 28, display: "flex", gap: 12 }}
            aria-label="Post pagination"
          >
            {cursor && (
              <Link href={`${localePathPrefix(locale)}/blog`} className="bos-btn sm">
                Newest posts
              </Link>
            )}
            {opinlyPage?.has_more && opinlyPage.next_cursor && (
              <Link
                href={`${localePathPrefix(locale)}/blog?cursor=${encodeURIComponent(opinlyPage.next_cursor)}`}
                className="bos-btn sm"
              >
                Older posts
              </Link>
            )}
          </nav>
        )}

        {/* coverage marquee (design: Blog OS testimonial marquee motion + card
            style). Populated with what the playbooks actually cover rather than
            invented customer quotes — this is a live site and we don't ship
            unverifiable social proof. */}
        <section className="pub-wrap" style={{ marginTop: 72 }} aria-label="What the playbooks cover">
          <h2 className="trend-head" style={{ textAlign: "center" }}>
            Every playbook, one obsession: a server that pays for itself
          </h2>
          <div className="marquee" style={{ marginTop: 22 }}>
            <div className="marquee-track">
              {[...COVERAGE, ...COVERAGE].map((c, i) => {
                const isClone = i >= COVERAGE.length;
                const inner = (
                  <>
                    <p className="q">{c.line}</p>
                    <div className="by">
                      <span className="av" aria-hidden="true">
                        {c.topic[0]}
                      </span>
                      <span>
                        <span className="nm">{c.topic}</span>
                        <span className="role">{c.tag}</span>
                      </span>
                    </div>
                  </>
                );
                // Real half links to the topic's pillar guide; the duplicated
                // half is the visual marquee clone and stays inert.
                return isClone ? (
                  <div className="mq-card" key={i} aria-hidden="true">
                    {inner}
                  </div>
                ) : (
                  <Link className="mq-card" key={i} href={`${localePathPrefix(locale)}${c.path}`} aria-label={`${c.topic} guides`}>
                    {inner}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* newsletter band (design: Blog OS, static beam ring + shimmer CTA) */}
        <section style={{ maxWidth: 620, margin: "72px auto 0", padding: "0 24px" }}>
          <div className="newsletter-band beam">
            <span className="bos-badge">Weekly · The Server Owner&apos;s Brief</span>
            <h2>The next playbook, in your inbox.</h2>
            <p className="pitch">
              One fix-order guide and one practical server tactic. No fluff, no spam.
            </p>
            <NewsletterForm />
          </div>
        </section>
      </main>
    </div>
  );
}

