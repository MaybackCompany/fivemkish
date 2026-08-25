import { describe, expect, it } from "vitest";

import { ogCover, ogCoverForPage } from "@/lib/blog-og";

describe("blog OG covers", () => {
  it("keeps generated on-page covers on the current origin", () => {
    const absolute = ogCover({
      title: "A FiveM guide",
      category: "Security",
      author: "Kishi",
      readingTime: 9,
    });

    expect(ogCoverForPage(absolute)).toBe(
      "/og?title=A+FiveM+guide&category=Security&author=Kishi&readingTime=9&w=1200&h=750",
    );
  });

  it("does not rewrite approved remote article images", () => {
    const remote = "https://cdn.example.com/article-cover.webp";
    expect(ogCoverForPage(remote)).toBe(remote);
  });
});
