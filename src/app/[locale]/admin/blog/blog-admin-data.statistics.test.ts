import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  articleFindMany: vi.fn(),
  leadCount: vi.fn(),
  leadFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    blogArticle: { findMany: mocks.articleFindMany },
    lead: { count: mocks.leadCount, findMany: mocks.leadFindMany },
  },
}));
vi.mock("@/lib/blog-qa", () => ({
  runQaChecks: vi.fn(() => [
    { id: "qa", label: "QA passes", level: "hard", pass: true, hint: "" },
  ]),
  canPublish: vi.fn(() => true),
  canonicalUrlOk: vi.fn(() => true),
}));

import { getBlogAdminData } from "./blog-admin-data";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.articleFindMany.mockResolvedValue([
    {
      id: "statistics-article",
      slug: "fivem-server-statistics",
      title: "FiveM server statistics",
      status: "published",
      cluster: "hosting-cost",
      authorName: "Kishi",
      reviewerName: "Kishi",
      targetQueryTheme: "FiveM server statistics",
      readingTime: 8,
      viewCount: 0,
      updatedAt: new Date("2026-08-10T00:00:00.000Z"),
      publishedAt: null,
      scheduledAt: null,
    },
  ]);
  mocks.leadCount.mockResolvedValue(0);
  mocks.leadFindMany.mockResolvedValue([]);
});

describe("Blog admin statistics consistency", () => {
  it("does not label the invalid reserved article publishable", async () => {
    const data = await getBlogAdminData();

    expect(data.rows[0].qaPass).toBe(false);
    expect(data.rows[0].publicationBlockReasons).toContainEqual(
      expect.stringMatching(/statistics/i),
    );
    expect(data.stats.needsAttention[0]?.reason).toMatch(/statistics/i);
  });
});
