import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  blogFindMany: vi.fn(),
  blogFindFirst: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    blogArticle: {
      findMany: mocks.blogFindMany,
      findFirst: mocks.blogFindFirst,
    },
  },
}));

import {
  publicArticleRefs,
  publicAuthorArchivePath,
  publishedArticleBySlug,
  publishedArticleCards,
} from "@/lib/blog-public";

describe("public blog visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.blogFindMany.mockResolvedValue([]);
    mocks.blogFindFirst.mockResolvedValue(null);
  });

  it("keeps an unreviewed database row out of card and related discovery even when noindex is false", async () => {
    const article = {
      slug: "public-guide",
      title: "A complete database guide",
      metaTitle: "Complete database guide",
      metaDescription:
        "A complete database-authored guide with enough metadata to pass the existing hard editorial checks safely.",
      excerpt: "A sufficiently descriptive article excerpt for the public card and archive surfaces.",
      canonicalUrl: "",
      noindex: false,
      heroImage: "/image.webp",
      authorName: "Kishi",
      reviewerName: "Kishi",
      category: "Frameworks",
      cluster: "frameworks-development",
      pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
      funnelStage: "tofu",
      targetQueryTheme: "database launch quality",
      primaryCta: "membership",
      quickAnswer: "A".repeat(120),
      bodyMd: `| Check | Result |\n| --- | --- |\n| QA | Pass |\n${"A".repeat(1500)}`,
      checklistMd: "- First\n- Second\n- Third",
      tableMd: "| Check | Result |\n| --- | --- |\n| QA | Pass |",
      commonMistakesMd: "A".repeat(120),
      quasarOpinionMd: "A".repeat(120),
      relatedSlugsJson: '["one","two"]',
      readingTime: 8,
      publishedAt: new Date("2026-08-01T00:00:00.000Z"),
      scheduledAt: null,
      updatedAt: new Date("2026-08-02T00:00:00.000Z"),
      viewCount: 1,
    };
    mocks.blogFindMany.mockResolvedValue([article]);

    await expect(publishedArticleCards()).resolves.toEqual([]);
    await expect(publicArticleRefs([article.slug])).resolves.toEqual([]);
  });

  it("keeps an unreviewed published database article loadable by its direct slug", async () => {
    const article = {
      slug: "private-guide",
      noindex: false,
      status: "published",
      publishedAt: new Date("2026-08-01T00:00:00.000Z"),
      scheduledAt: null,
    };
    mocks.blogFindFirst.mockResolvedValue(article);

    await expect(publishedArticleBySlug(article.slug)).resolves.toMatchObject({
      slug: article.slug,
      noindex: false,
    });
    expect(mocks.blogFindFirst).toHaveBeenCalledWith({
      where: expect.not.objectContaining({ noindex: false }),
    });
  });

  it("does not query or return the reserved statistics article while its contract is invalid", async () => {
    mocks.blogFindFirst.mockResolvedValue({
      slug: "fivem-server-statistics",
      status: "published",
    });

    await expect(
      publishedArticleBySlug("fivem-server-statistics"),
    ).resolves.toBeNull();
    expect(mocks.blogFindFirst).not.toHaveBeenCalled();
  });

  it("uses the registered author owner instead of creating a second Kishi archive", () => {
    expect(publicAuthorArchivePath("kishi")).toBe("/authors/kishi");
    expect(publicAuthorArchivePath("guest-author")).toBe(
      "/blog/authors/guest-author",
    );
  });
});
