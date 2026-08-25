import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  blogFindMany: vi.fn(),
  blogFindFirst: vi.fn(),
  blogUpdateMany: vi.fn(),
  transaction: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    blogArticle: {
      findMany: mocks.blogFindMany,
      findFirst: mocks.blogFindFirst,
      updateMany: mocks.blogUpdateMany,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

import {
  promoteDueScheduledArticles,
  publiclyVisible,
} from "@/lib/blog-public";
import { GET as publishScheduledBlog } from "@/app/api/cron/publish-scheduled-blog/route";
import { POST as recordBlogView } from "@/app/api/blog/view/route";

const now = new Date("2026-08-12T09:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  process.env.CRON_SECRET = "cron-secret";
  mocks.blogFindMany.mockResolvedValue([]);
  mocks.blogUpdateMany.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async (operations: Promise<unknown>[]) =>
    Promise.all(operations),
  );
  mocks.checkRateLimit.mockReturnValue({ allowed: true });
});

describe("scheduled blog publication integrity", () => {
  it("keeps future schedules private while allowing due schedules at the read boundary", () => {
    expect(publiclyVisible(now)).toEqual({
      OR: [
        { status: "published" },
        { status: "scheduled", scheduledAt: { lte: now } },
      ],
    });
  });

  it("promotes due rows conditionally and preserves the intended publication time", async () => {
    const scheduledAt = new Date("2026-08-12T08:30:00.000Z");
    mocks.blogFindMany.mockResolvedValue([
      { id: "article_1", slug: "ordinary-article", scheduledAt },
    ]);

    await expect(promoteDueScheduledArticles(now)).resolves.toBe(1);

    expect(mocks.blogFindMany).toHaveBeenCalledWith({
      where: {
        status: "scheduled",
        scheduledAt: { not: null, lte: now },
      },
      select: {
        id: true,
        slug: true,
        scheduledAt: true,
        title: true,
        metaTitle: true,
        metaDescription: true,
        excerpt: true,
        canonicalUrl: true,
        noindex: true,
        authorName: true,
        authorRole: true,
        reviewerName: true,
        reviewerRole: true,
        category: true,
        cluster: true,
        pillarPath: true,
        funnelStage: true,
        targetQueryTheme: true,
        primaryCta: true,
        secondaryCta: true,
        stickyCtaMode: true,
        stickyCtaLabel: true,
        stickyCtaHref: true,
        heroImage: true,
        ogImage: true,
        videoUrl: true,
        readingTime: true,
        quickAnswer: true,
        bodyMd: true,
        checklistMd: true,
        tableMd: true,
        commonMistakesMd: true,
        quasarOpinionMd: true,
        faqJson: true,
        sourcesJson: true,
        relatedSlugsJson: true,
        pricingJson: true,
        leadMagnetJson: true,
        stepsMd: true,
        blocksJson: true,
      },
    });
    expect(mocks.blogUpdateMany).toHaveBeenCalledWith({
      where: {
        id: "article_1",
        status: "scheduled",
        scheduledAt: { not: null, lte: now },
      },
      data: {
        status: "published",
        publishedAt: scheduledAt,
        scheduledAt: null,
      },
    });
  });

  it("does not promote the reserved statistics row while its contract is invalid", async () => {
    mocks.blogFindMany.mockResolvedValue([
      {
        id: "statistics-article",
        slug: "fivem-server-statistics",
        scheduledAt: new Date("2026-08-12T08:30:00.000Z"),
      },
    ]);

    await expect(promoteDueScheduledArticles(now)).resolves.toBe(0);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.blogUpdateMany).not.toHaveBeenCalled();
  });

  it("promotes only the ordinary row in a mixed batch", async () => {
    const scheduledAt = new Date("2026-08-12T08:30:00.000Z");
    mocks.blogFindMany.mockResolvedValue([
      {
        id: "statistics-article",
        slug: "fivem-server-statistics",
        scheduledAt,
      },
      { id: "ordinary-article", slug: "ordinary-article", scheduledAt },
    ]);

    await expect(promoteDueScheduledArticles(now)).resolves.toBe(1);
    expect(mocks.blogUpdateMany).toHaveBeenCalledTimes(1);
    expect(mocks.blogUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "ordinary-article" }),
      }),
    );
    expect(mocks.blogUpdateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "statistics-article" }),
      }),
    );
  });

  it("requires the cron secret before running bulk promotion", async () => {
    const unauthorized = await publishScheduledBlog(
      new NextRequest("http://localhost/api/cron/publish-scheduled-blog"),
    );
    expect(unauthorized.status).toBe(401);
    expect(mocks.blogFindMany).not.toHaveBeenCalled();

    const authorized = await publishScheduledBlog(
      new NextRequest("http://localhost/api/cron/publish-scheduled-blog", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(authorized.status).toBe(200);
    await expect(authorized.json()).resolves.toEqual({ ok: true, promoted: 0 });
  });

  it("self-heals and counts a due article when a view arrives before the cron", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const scheduledAt = new Date("2026-08-12T08:30:00.000Z");
    mocks.blogFindMany.mockResolvedValue([
      { id: "article_1", slug: "due-article", scheduledAt },
    ]);
    mocks.blogUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });

    const response = await recordBlogView(
      new NextRequest("http://localhost/api/blog/view", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: "analytics_consent=accepted",
          "x-forwarded-for": "203.0.113.1",
        },
        body: JSON.stringify({ slug: "due-article" }),
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, counted: true });
    expect(mocks.blogFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ slug: "due-article" }),
      }),
    );
    expect(mocks.blogUpdateMany).toHaveBeenLastCalledWith({
      where: { slug: "due-article", status: "published" },
      data: { viewCount: { increment: 1 } },
    });
  });

  it("does not count a public view before analytics consent", async () => {
    const response = await recordBlogView(
      new NextRequest("http://localhost/api/blog/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "due-article" }),
      }),
    );

    await expect(response.json()).resolves.toEqual({ ok: true, counted: false });
    expect(mocks.blogUpdateMany).not.toHaveBeenCalled();
  });
});
