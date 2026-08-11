import "../../blog/blog-design.css";
import "../learn-design.css";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Source_Serif_4 } from "next/font/google";
import { PILLARS, pillarBySlug } from "@/content/learn/registry";
import { renderMarkdown } from "@/lib/markdown";
import { publishedArticleCards } from "@/lib/blog-public";
import { localePathPrefix, DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from "@/i18n/config";
import { DEFAULT_OG_IMAGE, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { LEGACY_BLOG_SLUGS } from "@/lib/legacy-redirects";
import { buildArticle, buildBreadcrumb, buildFaqPage, buildHowToWithUrl } from "@/lib/jsonld";
import { ReadProgress, TocRail, StickyCta } from "../../blog/[slug]/ArticleChrome";

// Pillar page template — cornerstone anatomy (spec C/E): hero answer → TOC →
// sections → checklist → comparison → mistakes → Quasar recommendation →
// cluster articles → FAQ → CTA → author box. Blog OS design language.
// ISR so newly published cluster articles attach without a redeploy.
// force-static: these pillars are price-free content with no per-user data, so
// pin them static (a child reading cookies was tipping them to dynamic/no-store
// and blocking the edge cache). Matches the /learn hub.

export const dynamic = "force-static";
export const revalidate = 3600;
export const dynamicParams = false;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

const articleSerif = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-article-serif",
  display: "swap",
});

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

function sectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => PILLARS.map((p) => ({ locale, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const pillar = pillarBySlug(slug);
  if (!pillar) return { title: "Not found" };
  const url = `${SITE_URL}${localePathPrefix(locale)}/learn/${pillar.slug}`;
  const og = DEFAULT_OG_IMAGE;
  return {
    // SERP cap 2026-07-12: short brand suffix so title stays <=60 chars
    // (registry metaTitles are budgeted against " | FiveM Coach" = 13 chars).
    title: `${pillar.metaTitle} | FiveM Coach`,
    description: pillar.metaDescription,
    alternates: pageAlternates(locale, `/learn/${pillar.slug}`),
    openGraph: {
      title: pillar.metaTitle,
      description: pillar.metaDescription,
      url,
      type: "article",
      images: [{ url: og, width: 1200, height: 630, alt: pillar.title }],
      locale: LOCALE_META[locale].intlLocale,
    },
    twitter: { card: "summary_large_image", title: pillar.metaTitle, description: pillar.metaDescription, images: [og] },
  };
}

export default async function PillarPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) notFound();
  const pillar = pillarBySlug(slug);
  if (!pillar) notFound();

  // Published admin articles in this pillar's cluster (internal-linking spec F).
  const clusterArticles = (await publishedArticleCards().catch(() => []))
    .filter((a) => a.cluster === pillar.cluster && !Object.hasOwn(LEGACY_BLOG_SLUGS, a.slug))
    .slice(0, 6);

  const headings = pillar.sections.map((s) => ({ id: sectionId(s.title), text: s.title }));
  const url = `${SITE_URL}/${rawLocale}/learn/${pillar.slug}`;

  // JSON-LD routes through the typed builders (src/lib/jsonld.ts); every value
  // is computed here so the emitted bytes are unchanged.
  const jsonLd = [
    buildArticle({
      headline: pillar.metaTitle,
      description: pillar.metaDescription,
      author: { "@type": "Person", "@id": `${SITE_URL}/#kishi`, name: "Kishi", url: `${SITE_URL}/authors/kishi` },
      publisher: { ...publisherRef() },
      mainEntityOfPage: url,
      articleSection: "FiveM Server Owner Hub",
      inLanguage: LOCALE_META[rawLocale].intlLocale,
      speakableSelectors: [".blk-quickanswer", ".dek"],
    }),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}/${rawLocale}` },
      { name: "Learn", item: `${SITE_URL}/${rawLocale}/learn` },
      { name: pillar.title, item: url },
    ]),
    ...(pillar.faq.length > 0 ? [buildFaqPage(pillar.faq)] : []),
    // HowTo — only on pillars that teach an ordered procedure (pillar.howTo).
    // Steps mirror the VISIBLE section H2s 1:1 (same text + same #anchor id the
    // <h2> renders with) so the structured data reflects the on-page content.
    ...(pillar.howTo
      ? [
          buildHowToWithUrl({
            name: pillar.title,
            description: pillar.quickAnswer,
            steps: pillar.sections.map((s) => ({
              name: s.title,
              url: `${url}#${sectionId(s.title)}`,
            })),
          }),
        ]
      : []),
  ];

  return (
    <div className={`blogx learnx min-h-screen ${articleSerif.variable}`}>
      {jsonLd.map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <ReadProgress />

      <main id="main-content" className="pb-20">
        <header className="art-hero">
          <div className="mb-5 flex justify-center">
            <Link
              href={`/${rawLocale}/learn`}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-accent/40 hover:text-accent"
            >
              ← Server Owner Hub
            </Link>
          </div>
          <div className="kicker">
            <span className="badge">Pillar guide</span>
            <span>{pillar.stage}</span>
          </div>
          <h1>{pillar.title}</h1>
          <p className="dek">{pillar.dek}</p>
        </header>

        <div className="art-grid">
          <TocRail headings={headings} />

          <article>
            <div className="blk-quickanswer">
              <div className="ttl">Quick answer</div>
              <p>{pillar.quickAnswer}</p>
            </div>

            {pillar.sections.map((s) => (
              <section key={s.title}>
                <h2
                  id={sectionId(s.title)}
                  style={{
                    fontFamily: "var(--font-body, inherit)",
                    fontSize: 24,
                    fontWeight: 700,
                    letterSpacing: "-0.022em",
                    lineHeight: 1.22,
                    margin: "1.5em 0 0.55em",
                    color: "var(--bx-ink)",
                    scrollMarginTop: 96,
                  }}
                >
                  {s.title}
                </h2>
                <div className="article-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body, rawLocale) }} />
              </section>
            ))}

            <div className="blk-steps-card">
              <div className="ttl">The checklist</div>
              <div dangerouslySetInnerHTML={{ __html: renderMarkdown(pillar.checklistMd, rawLocale) }} />
            </div>

            <div className="article-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(pillar.tableMd, rawLocale) }} />

            <div className="blk-callout warn">
              <div style={{ minWidth: 0 }}>
                <div className="ttl">Common mistakes</div>
                <div dangerouslySetInnerHTML={{ __html: renderMarkdown(pillar.mistakesMd, rawLocale) }} />
              </div>
            </div>

            <div className="blk-opinion">
              <div className="ttl">The Quasar recommendation</div>
              <div className="article-body" style={{ fontSize: 17 }} dangerouslySetInnerHTML={{ __html: renderMarkdown(pillar.recommendationMd, rawLocale) }} />
            </div>

            {pillar.disclaimer && (
              <p style={{ fontSize: 12.5, color: "var(--bx-muted)", lineHeight: 1.6, marginTop: 18 }}>
                {pillar.disclaimer}
              </p>
            )}

            {clusterArticles.length > 0 && (
              <section style={{ marginTop: 30 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 12, fontFamily: "var(--font-body, inherit)" }}>
                  Latest in this cluster
                </h2>
                <div className="related-grid">
                  {clusterArticles.map((a) => (
                    <Link key={a.slug} href={`/${rawLocale}/blog/${a.slug}`} className="related-card">
                      <div className="t">{a.title}</div>
                      <div className="m">{a.readingTime} min read</div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {pillar.faq.length > 0 && (
              <div className="blk-faq">
                {pillar.faq.map((f) => (
                  <details key={f.q}>
                    <summary>{f.q}</summary>
                    <div className="a">{f.a}</div>
                  </details>
                ))}
              </div>
            )}

            <div className="blk-cta">
              <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em", margin: 0 }}>
                Want this handled with you, not alone?
              </h2>
              <p style={{ margin: "8px auto 18px", maxWidth: 440, fontSize: 14, color: "var(--bx-muted)" }}>
                Get a concrete plan for your server, or have us look at what you have built so far.
              </p>
              <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                <Link
                  href={`/${rawLocale}${pillar.primaryCta.href}`}
                  className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
                >
                  {pillar.primaryCta.label}
                </Link>
                <Link
                  href={`/${rawLocale}${pillar.secondaryCta.href}`}
                  className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
                >
                  {pillar.secondaryCta.label}
                </Link>
              </div>
            </div>

            <div className="author-card">
              <span className="avatar" aria-hidden>
                FC
              </span>
              <div>
                <div className="lbl">Maintained by</div>
                <div className="nm">
                  FiveM Coach by Quasar <span>· reviewed by Kishi</span>
                </div>
                <div style={{ fontSize: 13.5, color: "var(--bx-ink-2)", lineHeight: 1.6 }}>
                  Updated as the ecosystem changes. From the team behind Quasar Store.
                </div>
              </div>
            </div>

            <section style={{ marginTop: 28 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.015em", marginBottom: 12, fontFamily: "var(--font-body, inherit)" }}>
                Keep going
              </h2>
              <div className="related-grid">
                {pillar.related.map((r) => (
                  <Link key={r.href} href={`/${rawLocale}${r.href}`} className="related-card">
                    <div className="t">{r.label}</div>
                  </Link>
                ))}
              </div>
            </section>
          </article>

          <div className="art-spacer" />
        </div>
      </main>

      <StickyCta hook="Take the next step for your server." label={pillar.primaryCta.label} href={`/${rawLocale}${pillar.primaryCta.href}`} />
    </div>
  );
}

