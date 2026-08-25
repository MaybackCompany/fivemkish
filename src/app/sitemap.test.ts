import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publishedArticleCards: vi.fn(),
  fetchOpinlyCategories: vi.fn(),
  fetchOpinlyRoutes: vi.fn(),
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
    {
      slug: "fivem-server-hardware-requirements-by-player-count",
      title: "Withheld static owner",
      description: "This static article is not launch ready.",
      category: "Hosting",
      publishedAt: "2026-08-01",
    },
  ],
}));

vi.mock("@/lib/blog-public", () => ({
  publishedArticleCards: mocks.publishedArticleCards,
}));

vi.mock("@/lib/opinly", () => ({
  fetchOpinlyCategories: mocks.fetchOpinlyCategories,
  fetchOpinlyRoutes: mocks.fetchOpinlyRoutes,
}));

import sitemap from "@/app/sitemap";

describe("public sitemap policy", () => {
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
      ...["one", "two", "three"].map((slug) => ({
        slug,
        title: slug,
        excerpt: `${slug} approved article`,
        category: "Server owners",
        cluster: "build-launch",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      })),
    ]);
    mocks.fetchOpinlyRoutes.mockResolvedValue([
      {
        type: "post",
        slug: "opinly-live",
        lastModified: "2026-08-03T00:00:00.000Z",
      },
    ]);
    mocks.fetchOpinlyCategories.mockResolvedValue([
      {
        slug: "server-owners",
        title: "Server owners",
        description:
          "Learn how FiveM server owners choose frameworks, diagnose blockers, and ship reliable project milestones with practical context.",
        posts: [
          { slug: "one", lastPublishedAt: "2026-08-01" },
          { slug: "two", lastPublishedAt: "2026-08-02" },
          { slug: "three", lastPublishedAt: "2026-08-03" },
        ],
      },
      {
        slug: "thin",
        title: "Thin",
        description:
          "This introduction is long enough but its archive still contains fewer than three published articles today.",
        posts: [
          { slug: "one", lastPublishedAt: "2026-08-01" },
          { slug: "two", lastPublishedAt: "2026-08-02" },
        ],
      },
    ]);
  });

  it("emits only approved, English-first and content-qualified routes", async () => {
    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);
    const origin = new URL(urls[0]).origin;

    expect(urls).toContain(`${origin}/`);
    expect(urls).not.toContain(`${origin}/es`);
    expect(urls).not.toContain(`${origin}/fr`);
    expect(urls).toContain(`${origin}/plans/membership`);
    expect(urls).not.toContain(`${origin}/es/plans/membership`);
    expect(urls).toContain(
      `${origin}/school/lessons/install-fivem-client`,
    );
    expect(urls).not.toContain(`${origin}/school/lessons/anti-cheat`);
    expect(urls).toContain(`${origin}/blog/best-fivem-anticheat-2026`);
    expect(urls).toContain(`${origin}/blog/db-approved`);
    expect(urls).not.toContain(`${origin}/blog/opinly-live`);
    expect(urls).not.toContain(`${origin}/blog/fivem-coach-pricing`);
    expect(urls).not.toContain(`${origin}/blog/fivem-server-statistics`);
    expect(urls).not.toContain(
      `${origin}/blog/qbcore-server-setup-guide`,
    );
    expect(urls).toContain(`${origin}/blog/category/server-owners`);
    expect(urls).not.toContain(`${origin}/blog/category/thin`);
  });

  it("fails closed when the enabled database discovery source is unavailable", async () => {
    mocks.publishedArticleCards.mockRejectedValueOnce(new Error("database unavailable"));

    await expect(sitemap()).rejects.toThrow("database unavailable");
  });

  it("does not let an approved dynamic collision qualify a category archive", async () => {
    mocks.publishedArticleCards.mockResolvedValue([
      ...["hosting-one", "hosting-two"].map((slug) => ({
        slug,
        title: slug,
        excerpt: `${slug} approved article`,
        category: "Hosting",
        cluster: "hosting",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      })),
      {
        slug: "fivem-server-hardware-requirements-by-player-count",
        title: "Dynamic collision with a withheld static owner",
        excerpt: "The static-first owner must keep this row out of discovery.",
        category: "Hosting",
        cluster: "hosting",
        readingTime: 6,
        publishedAt: new Date("2026-08-02"),
        updatedAt: new Date("2026-08-02"),
        heroImage: "",
        viewCount: 0,
      },
    ]);
    mocks.fetchOpinlyCategories.mockResolvedValue([
      {
        slug: "hosting",
        title: "Hosting",
        description:
          "Learn how FiveM server owners evaluate hosting capacity, infrastructure tradeoffs, and reliable launch operations.",
        posts: [],
      },
    ]);

    const urls = (await sitemap()).map(({ url }) => url);
    const origin = new URL(urls[0]).origin;

    expect(urls).not.toContain(`${origin}/blog/category/hosting`);
  });
});
