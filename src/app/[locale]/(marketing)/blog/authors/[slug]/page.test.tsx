import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Instrument_Sans: () => ({ variable: "font-instrument" }),
  Source_Serif_4: () => ({ variable: "font-source-serif" }),
  JetBrains_Mono: () => ({ variable: "font-jetbrains" }),
}));

vi.mock("@/lib/blog-public", () => ({
  publicAuthorArchivePath: (slug: string) => `/blog/authors/${slug}`,
}));

vi.mock("@/lib/content-launch-policy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/content-launch-policy")>();
  return {
    ...actual,
    isLaunchApprovedContent: ({ slug }: { slug: string }) =>
      slug === "how-to-make-a-fivem-script",
  };
});

vi.mock("@/lib/opinly", () => ({
  fetchOpinlyAuthor: vi.fn(async () => ({
    name: "Guest Writer",
    slug: "guest-writer",
    bio: "A guest writer.",
    image: null,
    posts: [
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
      {
        slug: "how-to-make-a-fivem-script",
        title: "Gone Opinly guide",
        description: "A retired route simulated as future allowlisted content.",
        firstPublishedAt: "2026-08-18T00:00:00.000Z",
        lastPublishedAt: "2026-08-18T00:00:00.000Z",
        image: null,
        category: null,
        author: null,
        tags: [],
      },
    ],
  })),
  opinlyImageUrl: vi.fn(() => null),
}));

vi.mock("@/components/blog-4", async () => {
  const React = await import("react");
  return {
    BlogFourArticleCard: ({ article }: { article: { href: string; title: string } }) =>
      React.createElement("a", { href: article.href }, article.title),
  };
});

import BlogAuthorPage from "./page";

describe("blog author archive launch discovery", () => {
  it("does not link an unreviewed Opinly post", async () => {
    const view = await BlogAuthorPage({
      params: Promise.resolve({ locale: "en", slug: "guest-writer" }),
    });
    const html = renderToStaticMarkup(view);

    expect(html).toContain("Guest Writer");
    expect(html).not.toContain("/blog/unreviewed-opinly-guide");
    expect(html).not.toContain("/blog/how-to-make-a-fivem-script");
    expect(html).toContain("No published posts yet.");
  });
});
