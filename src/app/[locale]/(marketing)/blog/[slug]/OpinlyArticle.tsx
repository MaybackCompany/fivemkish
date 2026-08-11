import Link from "next/link";
import type { CSSProperties } from "react";
import type { OpinlyFullPost } from "@/lib/opinly";
import { opinlyImageUrl, opinlyReadingTime } from "@/lib/opinly";
import { ogCoverSocial } from "@/lib/blog-og";
import { blogFontVars } from "@/lib/blog-fonts";
import { categoryHue } from "../category-hue";
import { NewsletterForm } from "../NewsletterForm";
import { CodeCopy, ReadProgress, ShareRow, TocRail } from "./ArticleChrome";
import { renderOpinlyContent } from "./opinly-content";
import { localePathPrefix } from "@/i18n/config";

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

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function OpinlyArticle({
  post,
  locale,
  url,
  related,
}: {
  post: OpinlyFullPost;
  locale: string;
  url: string;
  related: OpinlyRelatedItem[];
}) {
  const { node: bodyNode, headings } = renderOpinlyContent(post.content);
  const category = post.category?.name ?? "Guide";
  const authorName = post.author?.name ?? "FiveM Coach";
  const readingTime = opinlyReadingTime(post.content);
  const cover =
    opinlyImageUrl(post.titleFile?.fileKey) ||
    ogCoverSocial({
      title: post.metaTitle || post.title,
      category,
      author: authorName,
      readingTime: readingTime ?? 4,
    });
  const showUpdated =
    post.modifiedAt && post.modifiedAt.slice(0, 10) !== post.firstPublishedAt.slice(0, 10);
  const faqs = (post.faqs ?? []).filter((f) => f.question && f.answer);

  return (
    <div className={`blog-os min-h-screen ${blogFontVars}`}>
      <ReadProgress />

      <main id="main-content" className="pb-24">
        <header className="art-hero aurora">
          <div style={{ marginBottom: 20 }}>
            <Link href={`${localePathPrefix(locale)}/blog`} className="bos-btn sm">
              All guides
            </Link>
          </div>
          <div className="kicker">
            <span className="bos-badge">{category}</span>
            <span>Guide{readingTime ? ` · ${readingTime} min read` : ""}</span>
          </div>
          <h1>{post.title}</h1>
          <p className="dek">{post.description}</p>
          <div className="byline">
            <span className="author-chip">
              <span className="av" aria-hidden="true">
                {initials(authorName)}
              </span>
              {post.author ? (
                <Link href={`${localePathPrefix(locale)}/blog/authors/${post.author.slug}`} className="nm hover:underline">
                  {authorName}
                </Link>
              ) : (
                <span className="nm">{authorName}</span>
              )}
            </span>
            <span>·</span>
            <time dateTime={post.firstPublishedAt}>
              Published {formatDate(post.firstPublishedAt)}
            </time>
            {showUpdated && (
              <>
                <span>·</span>
                <time dateTime={post.modifiedAt}>Updated {formatDate(post.modifiedAt)}</time>
              </>
            )}
          </div>
        </header>

        <div className="art-cover">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN / OG URLs, explicit dims */}
          <img
            src={cover}
            alt={post.titleFile?.altText || post.title}
            width={1200}
            height={525}
            loading="lazy"
            decoding="async"
          />
        </div>

        <div className="art-grid">
          <TocRail headings={headings} shareUrl={url} shareTitle={post.title} />

          <article>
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
          </article>

          <div className="art-spacer" />
        </div>

        {related.length > 0 && (
          <section className="pub-wrap" style={{ marginTop: 56 }} aria-label="Related guides">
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
    </div>
  );
}

