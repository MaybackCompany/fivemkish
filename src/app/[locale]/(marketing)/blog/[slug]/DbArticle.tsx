import Link from "next/link";
import type { BlogArticle } from "@/generated/prisma/client";
import { renderMarkdown, extractH2s } from "@/lib/markdown";
import { BLOG_CTAS } from "@/lib/blog-qa";
import { siteUrl } from "@/lib/blog-public";
import { publisherRef } from "@/lib/brand";
import { blogEditorialImage } from "@/lib/blog-images";
import { NewsletterForm } from "../NewsletterForm";
import { CodeCopy, ReadProgress, ShareRow, TocRail } from "./ArticleChrome";
import ArticleStickyBar from "./ArticleStickyBar";
import { PrevNext, type PrevNextRef } from "./PrevNext";
import { StatTicker } from "./StatTicker";
import {
  LeadMagnetBlock,
  PricingBlock,
  StepsBlock,
  parseLeadMagnet,
  parsePricing,
  parseSteps,
} from "./ConversionBlocks";
import { BlockRenderer } from "@/components/blog-blocks/BlockRenderer";
import { parseBlocks } from "@/lib/blog-blocks/types";
import { serializeJsonLd } from "@/lib/jsonld";
import { localePathPrefix } from "@/i18n/config";
import { LibreArticleShell } from "@/components/blog/LibreArticleShell";

// Admin-authored article renderer in the Blog OS design language: centered
// hero (kicker badge + display title + dek + byline), TOC rail with scroll-spy
// and share, serif article body, quick-answer block, steps/callout/opinion
// blocks, FAQ accordion, border-beam CTA, share row, prev/next, author card,
// related grid, read progress + sticky CTA. BlogPosting + BreadcrumbList
// JSON-LD. Markdown sanitized. Related entries arrive pre-validated from the
// page (unresolvable slugs already dropped).

export interface RelatedItem {
  slug: string;
  title: string;
  meta: string;
}

interface FaqItem {
  q: string;
  a: string;
}

const NO_APPROVED_DYNAMIC_SLUGS: ReadonlySet<string> = new Set();

function parseJson<T>(raw: string, fallback: T): T {
  try {
    const v = JSON.parse(raw);
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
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

export function DbArticle({
  article,
  locale,
  related,
  prev = null,
  next = null,
  approvedDynamicSlugs = NO_APPROVED_DYNAMIC_SLUGS,
}: {
  article: BlogArticle;
  locale: string;
  related: RelatedItem[];
  prev?: PrevNextRef | null;
  next?: PrevNextRef | null;
  approvedDynamicSlugs?: ReadonlySet<string>;
}) {
  const base = siteUrl();
  const url = `${base}${localePathPrefix(locale)}/blog/${article.slug}`;
  // Real cover when an admin set one, else the branded topic card. Every DB post
  // gets a cover this way (they ship without heroImage), used for the on-page
  // hero and the BlogPosting schema image.
  const cover = blogEditorialImage({
    image: article.heroImage,
    slug: article.slug,
    category: article.category || article.cluster,
  });
  const faq = parseJson<FaqItem[]>(article.faqJson, []).filter((f) => f?.q && f?.a);
  const sources = parseJson<{ label: string; url: string }[]>(article.sourcesJson, []).filter(
    (s) => s?.label && s?.url,
  );
  const primaryCta = BLOG_CTAS[article.primaryCta];
  const secondaryCta = article.secondaryCta ? BLOG_CTAS[article.secondaryCta] : null;

  // Optional conversion blocks (empty fields render nothing — old articles unaffected).
  const steps = parseSteps(article.stepsMd);
  const pricing = parsePricing(article.pricingJson);
  const leadMagnet = parseLeadMagnet(article.leadMagnetJson);

  // Sticky purchase bar: per-article mode set in the Blog OS editor.
  const sticky =
    article.stickyCtaMode === "off"
      ? null
      : article.stickyCtaMode === "custom" && article.stickyCtaHref.trim()
        ? {
            label: article.stickyCtaLabel.trim() || "See what's included",
            // Stored href is locale-agnostic; prefix the active locale for
            // internal paths so per-funnel sticky CTAs stay on the right locale.
            href: article.stickyCtaHref.trim().startsWith("/")
              ? `${localePathPrefix(locale)}${article.stickyCtaHref.trim()}`
              : article.stickyCtaHref.trim(),
          }
        : {
            label: "Get your server plan",
            href: `${localePathPrefix(locale)}/checkout?tier=elite&billing=yearly`,
          };

  // Block-model body takes precedence when present (design: Blog OS). Older
  // articles with empty blocksJson keep rendering from the markdown columns.
  const blocks = parseBlocks(article.blocksJson);
  const useBlocks = blocks.length > 0;

  const bodyHtml = renderMarkdown(article.bodyMd, "en", approvedDynamicSlugs);
  const blockHeadings = blocks
    .filter((b) => b.type === "h2" || b.type === "h3")
    .map((b) => ({ id: b.id, text: (b as { text: string }).text }));
  const headings = useBlocks ? blockHeadings : extractH2s(bodyHtml);
  const checklistHtml = renderMarkdown(article.checklistMd, "en", approvedDynamicSlugs);
  const tableHtml = renderMarkdown(article.tableMd, "en", approvedDynamicSlugs);
  const mistakesHtml = renderMarkdown(article.commonMistakesMd, "en", approvedDynamicSlugs);
  const opinionHtml = renderMarkdown(article.quasarOpinionMd, "en", approvedDynamicSlugs);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.metaTitle || article.title,
      description: article.metaDescription,
      // Resolve the byline to the canonical author entity when it's Kishi, so
      // blog authorship consolidates with the founder Person (#kishi) + bio page.
      author:
        article.authorName === "Kishi"
          ? { "@type": "Person", "@id": `${base}/#kishi`, name: "Kishi", url: `${base}/authors/kishi` }
          : { "@type": "Person", name: article.authorName },
      ...(article.reviewerName ? { reviewedBy: { "@type": "Person", name: article.reviewerName } } : {}),
      publisher: publisherRef(),
      datePublished: article.publishedAt?.toISOString(),
      dateModified: article.updatedAt.toISOString(),
      image: cover,
      mainEntityOfPage: url,
      // Answer-engine target: the rendered article summary is always visible.
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".dek"] },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${base}${localePathPrefix(locale) || "/"}` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${base}${localePathPrefix(locale)}/blog` },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
  ];

  return (
    <div className="blog-os libre-article-page min-h-screen">
      {jsonLd.map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      ))}
      <ReadProgress />
      <StatTicker />

      <LibreArticleShell
        locale={locale}
        title={article.title}
        description={article.excerpt}
        category={article.category || article.cluster || "Guide"}
        readingTime={article.readingTime}
        publishedAt={article.publishedAt?.toISOString()}
        updatedAt={article.updatedAt.toISOString()}
        authors={[
          {
            name: article.authorName || "FiveM Coach",
            ...(article.authorName === "Kishi"
              ? { href: `${localePathPrefix(locale)}/authors/kishi` }
              : {}),
          },
        ]}
        reviewedBy={article.reviewerName}
        cover={cover}
        coverAlt={article.metaTitle || article.title}
        rail={<TocRail headings={headings} shareUrl={url} shareTitle={article.title} />}
      >
            {!useBlocks && article.quickAnswer && (
              <div className="blk-quickanswer">
                <div className="ttl">Quick answer</div>
                <p>{article.quickAnswer}</p>
              </div>
            )}

            {/* inline TOC, shown only below the rail breakpoint (1040px) */}
            {headings.length > 0 && (
              <details className="toc-inline">
                <summary>On this page</summary>
                <nav>
                  {headings.map((h) => (
                    <a key={h.id} href={`#${h.id}`}>
                      {h.text}
                    </a>
                  ))}
                </nav>
              </details>
            )}

            {useBlocks ? (
              <div className="article-body">
                <BlockRenderer
                  blocks={blocks}
                  articleSlug={article.slug}
                  articleTitle={article.title}
                  articleUrl={url}
                  approvedDynamicSlugs={approvedDynamicSlugs}
                />
              </div>
            ) : (
              <>
                <div className="article-body" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
                <CodeCopy />

                {steps.length > 0 && <StepsBlock steps={steps} />}

                {checklistHtml && (
                  <div className="blk-steps-card">
                    <div className="ttl">Checklist</div>
                    <div dangerouslySetInnerHTML={{ __html: checklistHtml }} />
                  </div>
                )}

                {tableHtml && (
                  <div className="article-body" dangerouslySetInnerHTML={{ __html: tableHtml }} />
                )}

                {mistakesHtml && (
                  <div className="blk-callout warn">
                    <div style={{ minWidth: 0 }}>
                      <div className="ttl">Common mistakes</div>
                      <div dangerouslySetInnerHTML={{ __html: mistakesHtml }} />
                    </div>
                  </div>
                )}

                {opinionHtml && (
                  <div className="blk-opinion">
                    <div className="ttl">FiveMCoach perspective</div>
                    <div className="article-body" style={{ fontSize: 17 }} dangerouslySetInnerHTML={{ __html: opinionHtml }} />
                  </div>
                )}

                {pricing && <PricingBlock data={pricing} />}

                {leadMagnet && <LeadMagnetBlock data={leadMagnet} articleSlug={article.slug} />}

                {faq.length > 0 && (
                  <div className="blk-faq">
                    {faq.map((f, i) => (
                      <details key={f.q} open={i === 0}>
                        <summary>{f.q}</summary>
                        <div className="a">{f.a}</div>
                      </details>
                    ))}
                  </div>
                )}

              </>
            )}

            {/* Evidence notes — E-E-A-T: same callout the static template
                renders. The DB model's evidence field is sourcesJson
                ({label,url}), so the notes are the cited sources. Rendered for
                BOTH body models (blocks + markdown). External, nofollow. */}
            {sources.length > 0 && (
              <div className="blk-callout info">
                <div style={{ minWidth: 0 }}>
                  <div className="ttl">Evidence notes</div>
                  <ul style={{ margin: 0, paddingLeft: "1.2em" }}>
                    {sources.map((s) => (
                      <li key={s.url}>
                        <a href={s.url} target="_blank" rel="noopener nofollow">
                          {s.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* CTA — static border-beam card */}
            {primaryCta && (
              <div className="blk-cta beam">
                <h2>Ready for the next step?</h2>
                <p className="sub">
                  Stop guessing. Get a concrete plan for your server and move with confidence.
                </p>
                <div className="row">
                  <Link href={`${localePathPrefix(locale)}${primaryCta.href}`} className="bos-btn primary">
                    {primaryCta.label}
                  </Link>
                  {secondaryCta && (
                    <Link href={`${localePathPrefix(locale)}${secondaryCta.href}`} className="bos-btn">
                      {secondaryCta.label}
                    </Link>
                  )}
                </div>
              </div>
            )}

            <ShareRow url={url} title={article.title} />
            <PrevNext locale={locale} prev={prev} next={next} />

            {/* author card */}
            <div className="author-card">
              <span className="avatar" aria-hidden>
                {initials(article.authorName || "FC")}
              </span>
              <div>
                <div className="lbl">Written by</div>
                <div className="nm">
                  {article.authorName} {article.authorRole && <span>· {article.authorRole}</span>}
                </div>
                <div className="bio">
                  Part of the FiveMCoach team. We help server owners launch, fix, grow, and
                  monetize stable RP cities.
                </div>
              </div>
            </div>

            {/* newsletter (articleSlug attributes the lead to this guide) */}
            <div className="newsletter-band beam" style={{ marginTop: 44, padding: "32px 24px" }}>
              <span className="bos-badge">The FiveM Builder Brief</span>
              <h2 style={{ fontSize: 23 }}>Get one useful FiveM decision next.</h2>
              <p className="pitch">
                One practical problem, one clearer decision, and one actionable next step. No filler.
              </p>
              <NewsletterForm articleSlug={article.slug} />
            </div>

            {related.length > 0 && (
              <section style={{ marginTop: 44 }} aria-label="Related guides">
                <h2 className="related-head" style={{ fontSize: 18, marginBottom: 14 }}>
                  Read this next
                </h2>
                <div className="related-grid">
                  {related.map((item) => (
                    <Link key={item.slug} href={`${localePathPrefix(locale)}/blog/${item.slug}`} className="related-card">
                      <div className="t">{item.title}</div>
                      <div className="m">{item.meta}</div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
      </LibreArticleShell>

      {sticky && (
        <ArticleStickyBar
          label={sticky.label}
          href={sticky.href}
          text="Stop guessing. Build your server with a plan."
        />
      )}
    </div>
  );
}
