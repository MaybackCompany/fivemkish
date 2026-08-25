import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publishedArticleCards: vi.fn(),
  fetchOpinlyCategories: vi.fn(),
  fetchOpinlyPosts: vi.fn(),
}));

vi.mock("next/font/google", () => ({
  Instrument_Sans: () => ({ variable: "font-instrument" }),
  Source_Serif_4: () => ({ variable: "font-source-serif" }),
  JetBrains_Mono: () => ({ variable: "font-jetbrains" }),
}));

vi.mock("@/lib/blog-public", () => ({
  publishedArticleCards: mocks.publishedArticleCards,
}));

vi.mock("@/lib/opinly", () => ({
  fetchOpinlyCategories: mocks.fetchOpinlyCategories,
  fetchOpinlyPosts: mocks.fetchOpinlyPosts,
  opinlyImageUrl: vi.fn(() => null),
}));

import BlogCategoryPage, { generateMetadata } from "./page";

describe("blog category static fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publishedArticleCards.mockResolvedValue([]);
    mocks.fetchOpinlyCategories.mockResolvedValue([]);
    mocks.fetchOpinlyPosts.mockResolvedValue(null);
  });

  it("excludes redirect and gone database paths even if a future allowlist returns them", async () => {
    mocks.publishedArticleCards.mockResolvedValue([
      {
        slug: "how-to-make-a-fivem-script",
        title: "Gone database article",
        excerpt: "A retired article must not re-enter category discovery.",
        category: "Playbook",
        cluster: "build-launch",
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
        category: "Playbook",
        cluster: "build-launch",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      },
    ]);

    const view = await BlogCategoryPage({
      params: Promise.resolve({ locale: "en", slug: "playbook" }),
      searchParams: Promise.resolve({}),
    });
    const html = renderToStaticMarkup(view);

    expect(html).not.toContain("/blog/how-to-make-a-fivem-script");
    expect(html).not.toContain("/blog/fivem-coach-pricing");
  });

  it("renders only launch-approved static posts when remote and database sources are unavailable", async () => {
    const view = await BlogCategoryPage({
      params: Promise.resolve({ locale: "en", slug: "playbook" }),
      searchParams: Promise.resolve({}),
    });
    const html = renderToStaticMarkup(view);

    expect(html).toContain("<h1>Playbook</h1>");
    expect(html).toContain("7-Day FiveM Server Launch Playbook");
    expect(html).not.toContain("How to Make a FiveM Server in 2026");
    expect(html).not.toContain("No posts in this topic yet.");
  });

  it("keeps the archive noindex until its articles enter the launch-ready inventory", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: "playbook" }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toContain("/blog/category/playbook");
  });

  it("requires the shared resolver to accept a content-qualified archive path", async () => {
    const description =
      "Learn how server owners evaluate framework tradeoffs, debug launch blockers, and prioritize reliable project milestones.";
    mocks.fetchOpinlyCategories.mockResolvedValue([
      {
        slug: "server--owners",
        title: "Server owners",
        description,
        posts: [],
      },
    ]);
    mocks.publishedArticleCards.mockResolvedValue(
      ["one", "two", "three"].map((slug) => ({
        slug,
        title: slug,
        excerpt: `${slug} article`,
        category: "Server owners",
        cluster: "build-launch",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      })),
    );

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: "server--owners" }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
  });

  it("indexes a qualified archive only after the resolver receives its evidence", async () => {
    const description =
      "Learn how server owners evaluate framework tradeoffs, debug launch blockers, and prioritize reliable project milestones.";
    mocks.fetchOpinlyCategories.mockResolvedValue([
      { slug: "server-owners", title: "Server owners", description, posts: [] },
    ]);
    mocks.publishedArticleCards.mockResolvedValue(
      ["one", "two", "three"].map((slug) => ({
        slug,
        title: slug,
        excerpt: `${slug} article`,
        category: "Server owners",
        cluster: "build-launch",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      })),
    );

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: "server-owners" }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata.robots).toBeUndefined();
  });

  it("does not let an approved dynamic collision with a withheld static owner qualify the archive", async () => {
    const description =
      "Learn how FiveM server owners evaluate hosting capacity, infrastructure tradeoffs, and reliable launch operations.";
    mocks.fetchOpinlyCategories.mockResolvedValue([
      { slug: "hosting", title: "Hosting", description, posts: [] },
    ]);
    mocks.publishedArticleCards.mockResolvedValue([
      ...["hosting-one", "hosting-two"].map((slug) => ({
        slug,
        title: slug,
        excerpt: `${slug} article`,
        category: "Hosting",
        cluster: "hosting",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      })),
      {
        slug: "fivem-server-hardware-requirements-by-player-count",
        title: "Dynamic collision with a withheld static owner",
        excerpt: "The static-first owner must keep this row out of discovery.",
        category: "Hosting",
        cluster: "hosting",
        readingTime: 5,
        publishedAt: new Date("2026-08-18"),
        updatedAt: new Date("2026-08-18"),
        heroImage: "",
        viewCount: 0,
      },
    ]);

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", slug: "hosting" }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata.robots).toMatchObject({ index: false, follow: true });
  });
});
