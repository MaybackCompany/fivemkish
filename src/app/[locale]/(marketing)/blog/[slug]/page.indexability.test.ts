import type { BlogArticle } from "@/generated/prisma/client";
import type { OpinlyFullPost } from "@/lib/opinly";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publishedArticleBySlug: vi.fn(),
  publishedArticleCards: vi.fn(),
  fetchOpinlyPost: vi.fn(),
}));

vi.mock("next/font/google", () => ({
  Instrument_Sans: () => ({ variable: "font-instrument" }),
  Source_Serif_4: () => ({ variable: "font-source-serif" }),
  JetBrains_Mono: () => ({ variable: "font-jetbrains" }),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
  };
});

vi.mock("@/lib/blog-public", () => ({
  blogSettings: vi.fn(async () => ({
    titleTemplate: "%s | FiveM Coach",
    descriptionTemplate: "",
  })),
  publicArticleRefs: vi.fn(async () => []),
  publishedArticleBySlug: mocks.publishedArticleBySlug,
  publishedArticleCards: mocks.publishedArticleCards,
}));

vi.mock("@/lib/opinly", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/opinly")>();
  return {
    ...original,
    fetchOpinlyPost: mocks.fetchOpinlyPost,
    fetchOpinlyPosts: vi.fn(async () => null),
  };
});

import { getPostBySlug } from "@/content/blog/posts";
import BlogPostPage, { generateMetadata } from "./page";

const dbArticle: BlogArticle = {
  id: "db-article",
  slug: "unreviewed-db-guide",
  title: "A complete database guide",
  metaTitle: "Complete database guide",
  metaDescription:
    "A complete database-authored guide with enough metadata to pass the existing hard editorial checks safely.",
  excerpt: "A sufficiently descriptive article excerpt for the public card and archive surfaces.",
  canonicalUrl: "",
  noindex: false,
  authorName: "Kishi",
  authorRole: "Founder",
  reviewerName: "Kishi",
  reviewerRole: "Reviewer",
  category: "Frameworks",
  cluster: "frameworks-development",
  pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
  funnelStage: "tofu",
  targetQueryTheme: "database launch quality",
  primaryCta: "membership",
  secondaryCta: "",
  stickyCtaMode: "off",
  stickyCtaLabel: "",
  stickyCtaHref: "",
  heroImage: "/image.webp",
  ogImage: "",
  videoUrl: "",
  readingTime: 8,
  quickAnswer: "A".repeat(120),
  bodyMd: `| Check | Result |\n| --- | --- |\n| QA | Pass |\n${"A".repeat(1500)}`,
  checklistMd: "- First\n- Second\n- Third",
  tableMd: "| Check | Result |\n| --- | --- |\n| QA | Pass |",
  commonMistakesMd: "A".repeat(120),
  quasarOpinionMd: "A".repeat(120),
  faqJson: "[]",
  sourcesJson: "[]",
  relatedSlugsJson: '["one","two"]',
  pricingJson: "[]",
  leadMagnetJson: "{}",
  stepsMd: "",
  blocksJson: "[]",
  status: "published",
  publishedAt: new Date("2026-08-18T00:00:00.000Z"),
  scheduledAt: null,
  viewCount: 0,
  createdAt: new Date("2026-08-18T00:00:00.000Z"),
  updatedAt: new Date("2026-08-18T00:00:00.000Z"),
};

const opinlyPost: OpinlyFullPost = {
  slug: "unreviewed-opinly-guide",
  title: "Unreviewed Opinly guide",
  description: "An Opinly article without an approved quality adapter.",
  metaTitle: "Unreviewed Opinly guide",
  metaDescription: "An Opinly article without an approved quality adapter.",
  titleFile: null,
  firstPublishedAt: "2026-08-18T00:00:00.000Z",
  modifiedAt: "2026-08-18T00:00:00.000Z",
  author: null,
  faqs: null,
  category: null,
  tags: [],
  content: { type: "doc", content: [] },
};

describe("direct article indexability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publishedArticleBySlug.mockResolvedValue(null);
    mocks.publishedArticleCards.mockResolvedValue([]);
    mocks.fetchOpinlyPost.mockResolvedValue(null);
  });

  it("keeps a withheld static route reachable but withholds its draft metadata and body", async () => {
    const slug = "fivem-server-hardware-requirements-by-player-count";
    const metadata = await generateMetadata({
      params: Promise.resolve({
        locale: "en",
        slug,
      }),
    });
    const html = renderToStaticMarkup(
      await BlogPostPage({ params: Promise.resolve({ locale: "en", slug }) }),
    );

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.title).toContain("Editorial review");
    expect(html).toContain("This article is under editorial review");
    expect(html).not.toContain(getPostBySlug(slug)?.title);
  });

  it("marks a published noindex=false database article noindex until explicit review", async () => {
    mocks.publishedArticleBySlug.mockResolvedValue(dbArticle);

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: dbArticle.slug }),
    });
    const html = renderToStaticMarkup(
      await BlogPostPage({ params: Promise.resolve({ locale: "en", slug: dbArticle.slug }) }),
    );

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.title).toContain("Editorial review");
    expect(html).toContain("This article is under editorial review");
    expect(html).not.toContain(dbArticle.title);
  });

  it("marks an Opinly article noindex until a reviewed quality adapter approves it", async () => {
    mocks.fetchOpinlyPost.mockResolvedValue(opinlyPost);

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: opinlyPost.slug }),
    });
    const html = renderToStaticMarkup(
      await BlogPostPage({ params: Promise.resolve({ locale: "en", slug: opinlyPost.slug }) }),
    );

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.title).toContain("Editorial review");
    expect(html).toContain("This article is under editorial review");
    expect(html).not.toContain(opinlyPost.title);
  });

  it("returns not-found before static, database, or Opinly resolution for invalid statistics evidence", async () => {
    await expect(
      BlogPostPage({
        params: Promise.resolve({
          locale: "en",
          slug: "fivem-server-statistics",
        }),
      }),
    ).rejects.toThrow("not found");

    expect(mocks.publishedArticleBySlug).not.toHaveBeenCalled();
    expect(mocks.fetchOpinlyPost).not.toHaveBeenCalled();
  });

  it("keeps gate-approved dynamic links in a static body while unwrapping withheld links", async () => {
    mocks.publishedArticleCards.mockResolvedValue([
      { slug: "reviewed-dynamic-guide" },
    ]);
    const post = getPostBySlug("best-fivem-anticheat-2026");
    if (!post) throw new Error("approved static fixture missing");
    const body = vi.spyOn(post, "body").mockReturnValue(
      createElement(
        "p",
        null,
        createElement(
          "a",
          { href: "/blog/reviewed-dynamic-guide" },
          "Approved dynamic guide",
        ),
        createElement(
          "a",
          { href: "/blog/fivem-server-hardware-requirements-by-player-count" },
          "Withheld guide",
        ),
      ),
    );

    try {
      const html = renderToStaticMarkup(
        await BlogPostPage({
          params: Promise.resolve({ locale: "en", slug: post.slug }),
        }),
      );

      expect(mocks.publishedArticleCards).toHaveBeenCalledTimes(1);
      expect(html).toContain('href="/blog/reviewed-dynamic-guide"');
      expect(html).not.toContain(
        'href="/blog/fivem-server-hardware-requirements-by-player-count"',
      );
      expect(html).toContain("Withheld guide");
    } finally {
      body.mockRestore();
    }
  });
});
