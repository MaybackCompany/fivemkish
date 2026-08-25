import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publishedArticleCards: vi.fn(),
  fetchOpinlyRssItems: vi.fn(),
}));

vi.mock("@/content/blog/posts", () => ({
  POSTS: [
    {
      slug: "best-fivem-anticheat-2026",
      title: "Static live",
      description: "A live static article.",
      category: "Server owners",
      publishedAt: "2026-08-01",
    },
    {
      slug: "qbcore-server-setup-guide",
      title: "Redirecting static source",
      description: "This URL redirects.",
      category: "Server owners",
      publishedAt: "2026-08-01",
    },
  ],
}));

vi.mock("@/lib/blog-public", () => ({
  publishedArticleCards: mocks.publishedArticleCards,
}));

vi.mock("@/lib/opinly", () => ({
  fetchOpinlyRssItems: mocks.fetchOpinlyRssItems,
}));

import { GET } from "@/app/rss.xml/route";

describe("RSS indexability policy", () => {
  beforeEach(() => {
    mocks.publishedArticleCards.mockResolvedValue([
      {
        slug: "db-approved",
        title: "Approved DB guide",
        excerpt: "Approved by the shared database launch gate.",
        category: "Frameworks",
        cluster: "frameworks-development",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      },
      {
        slug: "fivem-coach-pricing",
        title: "Redirecting commercial guide",
        excerpt: "This route redirects to Plans.",
        category: "FiveM Basics",
        cluster: "build-launch",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      },
      {
        slug: "fivem-server-statistics",
        title: "Reserved statistics candidate",
        excerpt: "Must stay out until its evidence contract passes.",
        category: "Server owners",
        cluster: "build-launch",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      },
    ]);
    mocks.fetchOpinlyRssItems.mockResolvedValue([
      {
        slug: "opinly-live",
        title: "Opinly live",
        description: "A live Opinly article.",
        date: "2026-08-03",
        categories: ["FiveM"],
      },
      {
        slug: "fivem-server-list",
        title: "Redirecting Opinly source",
        description: "This URL redirects.",
        date: "2026-08-03",
        categories: ["FiveM"],
      },
    ]);
  });

  it("publishes only canonical indexable articles under the active brand", async () => {
    const response = await GET();
    const xml = await response.text();

    expect(response.status).toBe(200);
    expect(xml).toContain("<title>FiveMCoach Blog</title>");
    expect(xml).toContain("/blog/best-fivem-anticheat-2026");
    expect(xml).toContain("/blog/db-approved");
    expect(xml).not.toContain("/blog/opinly-live");
    expect(xml).not.toContain("/blog/fivem-coach-pricing");
    expect(xml).not.toContain("/blog/fivem-server-statistics");
    expect(xml).not.toContain("/blog/qbcore-server-setup-guide");
    expect(xml).not.toContain("/blog/fivem-server-list");
  });
});
