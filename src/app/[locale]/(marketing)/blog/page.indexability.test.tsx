import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publishedArticleCards: vi.fn(),
  fetchOpinlyPosts: vi.fn(),
}));

vi.mock("@/lib/blog-public", () => ({
  publishedArticleCards: mocks.publishedArticleCards,
}));

vi.mock("@/lib/opinly", () => ({
  fetchOpinlyPosts: mocks.fetchOpinlyPosts,
  opinlyImageUrl: vi.fn(() => null),
}));

vi.mock("@/components/blog-4", async () => {
  const React = await import("react");
  return {
    default: ({ articles }: { articles: { href: string; title: string }[] }) =>
      React.createElement(
        "nav",
        null,
        articles.map((article) =>
          React.createElement("a", { href: article.href, key: article.href }, article.title),
        ),
      ),
  };
});

import BlogPage from "./page";

describe("blog hub launch discovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publishedArticleCards.mockResolvedValue([]);
    mocks.fetchOpinlyPosts.mockResolvedValue({
      data: [
        {
          slug: "unreviewed-opinly-guide",
          title: "Unreviewed Opinly guide",
          description: "Not reviewed for launch.",
          firstPublishedAt: "2026-08-18T00:00:00.000Z",
          lastPublishedAt: "2026-08-18T00:00:00.000Z",
          image: null,
          category: null,
          author: null,
          tags: [],
        },
      ],
      has_more: false,
      next_cursor: null,
    });
  });

  it("links only the reviewed static launch inventory", async () => {
    mocks.publishedArticleCards.mockResolvedValue([
      {
        slug: "how-to-make-a-fivem-script",
        title: "Gone database article",
        excerpt: "A retired article must not re-enter discovery.",
        category: "FiveM Development",
        cluster: "frameworks-development",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      },
      {
        slug: "fivem-coach-pricing",
        title: "Redirecting database article",
        excerpt: "A commercial article consolidated into Plans.",
        category: "FiveM Basics",
        cluster: "build-launch",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      },
      {
        slug: "fivem-server-statistics",
        title: "Reserved statistics candidate",
        excerpt: "Must stay out until its evidence contract passes.",
        category: "Server owners",
        cluster: "build-launch",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      },
    ]);
    const view = await BlogPage({
      params: Promise.resolve({ locale: "en" }),
      searchParams: Promise.resolve({}),
    });
    const html = renderToStaticMarkup(view);

    expect(html).toContain("/blog/best-fivem-anticheat-2026");
    expect(html).not.toContain("/blog/fivem-server-hardware-requirements-by-player-count");
    expect(html).not.toContain("/blog/unreviewed-opinly-guide");
    expect(html).not.toContain("/blog/how-to-make-a-fivem-script");
    expect(html).not.toContain("/blog/fivem-coach-pricing");
    expect(html).not.toContain("/blog/fivem-server-statistics");
  });
});
