import Link from "next/link";
import type { CSSProperties } from "react";
import type { OpinlyFullPost } from "@/lib/opinly";
import { opinlyImageUrl, opinlyReadingTime } from "@/lib/opinly";
import { blogEditorialImage } from "@/lib/blog-images";
import { blogFontVars } from "@/lib/blog-fonts";
import { categoryHue } from "../category-hue";
import { NewsletterForm } from "../NewsletterForm";
import { CodeCopy, ReadProgress, ShareRow, TocRail } from "./ArticleChrome";
import { renderOpinlyContent } from "./opinly-content";
import { localePathPrefix } from "@/i18n/config";
import { LibreArticleShell } from "@/components/blog/LibreArticleShell";

// Opinly-sourced article in the Blog OS design language — mirrors the registry
// post template (page.tsx) and DbArticle: centered aurora hero, wide cover,
// TOC rail, serif body, FAQ accordion, share row, author card, newsletter band.

export interface OpinlyRelatedItem {
  slug: string;
  title: string;
  meta: string;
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

export function OpinlyArticle({
  post,
  locale,
  url,
  related,
  approvedDynamicSlugs,
}: {
  post: OpinlyFullPost;
  locale: string;
  url: string;
  related: OpinlyRelatedItem[];
  approvedDynamicSlugs?: ReadonlySet<string>;
}) {
  const { node: bodyNode, headings } = renderOpinlyContent(
    post.content,
    approvedDynamicSlugs,
  );
  const category = post.category?.name ?? "Guide";
  const authorName = post.author?.name ?? "FiveM Coach";
  const readingTime = opinlyReadingTime(post.content);
  const cover = blogEditorialImage({
    image: opinlyImageUrl(post.titleFile?.fileKey),
    slug: post.slug,
    category,
  });
  const showUpdated =
    post.modifiedAt && post.modifiedAt.slice(0, 10) !== post.firstPublishedAt.slice(0, 10);
  const faqs = (post.faqs ?? []).filter((f) => f.question && f.answer);

  return (
    <div className={`blog-os libre-article-page min-h-screen ${blogFontVars}`}>
      <ReadProgress />

      <LibreArticleShell
        locale={locale}
        title={post.title}
        description={post.description}
        category={category}
        readingTime={readingTime}
        publishedAt={post.firstPublishedAt}
        updatedAt={showUpdated ? post.modifiedAt : null}
        authors={[
          {
            name: authorName,
            ...(post.author
              ? { href: `${localePathPrefix(locale)}/blog/authors/${post.author.slug}` }
              : {}),
          },
        ]}
        cover={cover}
        coverAlt={post.titleFile?.altText || post.title}
        rail={<TocRail headings={headings} shareUrl={url} shareTitle={post.title} />}
      >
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

            {faqs.length > 0 && (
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
                  {faqs.map((f, i) => (
                    <details key={f.question} open={i === 0}>
                      <summary>{f.question}</summary>
                      <div className="a">{f.answer}</div>
                    </details>
                  ))}
                </div>
              </section>
            )}

            <ShareRow url={url} title={post.title} />

            <div className="author-card">
              <span className="avatar" aria-hidden="true">
                {initials(authorName)}
              </span>
              <div>
                <div className="lbl">Written by</div>
                <div className="nm">{authorName}</div>
                {post.author?.bio && <div className="bio">{post.author.bio}</div>}
              </div>
            </div>

        {related.length > 0 && (
          <section className="libre-article-two__related" aria-label="Related guides">
            <h2 className="related-head">Read this next</h2>
            <div className="related-grid cols3">
              {related.map((p) => (
                <Link key={p.slug} href={`${localePathPrefix(locale)}/blog/${p.slug}`} className="related-card">
                  <div
                    className="meta"
                    style={{ marginBottom: 8, "--cat-h": categoryHue(p.meta) } as CSSProperties}
                  >
                    <span className="cat">
                      <span className="dot" aria-hidden />
                      {p.meta}
                    </span>
                  </div>
                  <div className="t">{p.title}</div>
                </Link>
              ))}
            </div>
          </section>
        )}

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
    </div>
  );
}
