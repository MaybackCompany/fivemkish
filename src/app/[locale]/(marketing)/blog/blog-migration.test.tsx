import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LibreArticleShell } from "@/components/blog/LibreArticleShell";
import { NewsletterForm } from "./NewsletterForm";

const BLOG_ROOT = join(process.cwd(), "src/app/[locale]/(marketing)/blog");

describe("approved blog migration", () => {

  it("renders the exact Tailark grid-2 article structure and extension slots", () => {
    const html = renderToStaticMarkup(
      <LibreArticleShell
        locale="en"
        title="Choosing a FiveM framework"
        description="A decision guide."
        category="Frameworks"
        readingTime={8}
        publishedAt="2026-08-10T00:00:00.000Z"
        authors={[{ name: "Kishi", href: "/authors/kishi" }]}
        cover="/cover.png"
        rail={<nav>On this page</nav>}
        after={<section>Related guides</section>}
      >
        <p>Article body</p>
      </LibreArticleShell>,
    );

    expect(html).toContain('data-template="grid-2-blog-article-one"');
    expect(html).toContain("grid-cols-[auto_1fr_auto]");
    expect(html).toContain("max-w-276");
    expect(html).toContain("grid-cols-[auto_1fr]");
    expect(html).toContain("max-w-3xl");
    expect(html).toContain("lg:sticky lg:top-20");
    expect(html).toContain("Choosing a FiveM framework");
    expect(html).toContain("On this page");
    expect(html).toContain("Article body");
    expect(html).toContain("Related guides");
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
  });

  it("keeps the newsletter label visible and exposes a live status region", () => {
    const html = renderToStaticMarkup(<NewsletterForm />);

    expect(html).toContain("newsletter-form__label");
    expect(html).toContain("Email address");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("caps migration H1s at Landing V3 scale and respects reduced motion in the TOC", () => {
    const css = readFileSync(join(BLOG_ROOT, "blog-os.css"), "utf8");
    const chrome = readFileSync(join(BLOG_ROOT, "[slug]/ArticleChrome.tsx"), "utf8");
    const post = readFileSync(
      join(process.cwd(), "src/content/blog/posts/best-fivem-scripts-esx-qbcore-standalone.tsx"),
      "utf8",
    );

    expect(css).toContain("font-size: clamp(38px, 5vw, 52px)");
    expect(css).not.toContain("font-size: clamp(58px, 10vw, 118px)");
    expect(chrome).toContain('(prefers-reduced-motion: reduce)');
    expect(chrome).toContain('behavior: reduceMotion ? "auto" : "smooth"');
    expect(post).toContain('heroImage: "/images/blog/best-fivem-scripts-esx-qbcore-standalone.webp"');
  });

  it("keeps all three index sources and the static-first article resolver", () => {
    const index = readFileSync(join(BLOG_ROOT, "page.tsx"), "utf8");
    const article = readFileSync(join(BLOG_ROOT, "[slug]/page.tsx"), "utf8");

    expect(index).toContain("launchReadyStaticPosts(POSTS)");
    expect(index).toContain("publishedArticleCards");
    expect(index).toContain("fetchOpinlyPosts");
    const staticLookup = article.indexOf("const post = getPostBySlug(slug)");
    const dbLookup = article.indexOf("const article = await publicDbArticleOrNull(slug)");
    const opinlyLookup = article.indexOf("const opinly = await fetchOpinlyPost(slug)");
    expect(staticLookup).toBeGreaterThan(-1);
    expect(dbLookup).toBeGreaterThan(staticLookup);
    expect(opinlyLookup).toBeGreaterThan(dbLookup);
  });

  it("retains SEO, content and conversion contracts across all article sources", () => {
    const index = readFileSync(join(BLOG_ROOT, "page.tsx"), "utf8");
    const article = readFileSync(join(BLOG_ROOT, "[slug]/page.tsx"), "utf8");
    const dbArticle = readFileSync(join(BLOG_ROOT, "[slug]/DbArticle.tsx"), "utf8");
    const opinlyArticle = readFileSync(join(BLOG_ROOT, "[slug]/OpinlyArticle.tsx"), "utf8");
    expect(index).toContain("<BlogFour articles={allCards} />");
    expect(index).toContain("launchReadyStaticPosts(POSTS)");
    expect(index).not.toContain("BlogIndexClient");
    expect(index).toContain("buildBlogListJsonLd(locale, allCards)");
    for (const source of [article, dbArticle, opinlyArticle]) {
      expect(source).toContain("LibreArticleShell");
      expect(source).toContain("ShareRow");
      expect(source).toContain("NewsletterForm");
      expect(source).toContain("Related guides");
    }
    expect(article).toContain("ViewPing");
    expect(article).toContain("processArticleBody");
    expect(article).toContain("post.faq");
    expect(article).not.toContain('"@type": "FAQPage"');
    expect(dbArticle).not.toContain("buildFaqPage");
    expect(dbArticle).toContain("renderMarkdown");
    expect(opinlyArticle).toContain("renderOpinlyContent");
    expect(opinlyArticle).toContain("post.faqs");
  });

  it("uses the shared card language in archives and keeps DB category coverage", () => {
    const category = readFileSync(join(BLOG_ROOT, "category/[slug]/page.tsx"), "utf8");
    const author = readFileSync(join(BLOG_ROOT, "authors/[slug]/page.tsx"), "utf8");

    expect(category).toContain("publishedArticleCards");
    expect(category).toContain("<BlogFourArticleCard");
    expect(author).toContain("<BlogFourArticleCard");
    expect(category).not.toContain('className="related-card"');
    expect(author).not.toContain('className="related-card"');
  });
});
