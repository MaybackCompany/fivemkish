import { describe, expect, it } from "vitest";

import { metadata } from "@/app/[locale]/admin/north-star/layout";
import {
  PRIVATE_PATHS,
  ROBOTS_BLOCKED_PATHS,
  STATIC_SITEMAP_PAGES,
  isPublicPagePath,
} from "@/lib/public-routes";

describe("north-star preview route boundary", () => {
  it("exports explicit noindex, nofollow metadata", () => {
    expect(metadata.robots).toMatchObject({
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    });
  });

  it("stays private, robots-blocked, and absent from the sitemap", () => {
    expect(isPublicPagePath("/admin/north-star")).toBe(false);
    expect(PRIVATE_PATHS).toContain("/admin/*");
    expect(ROBOTS_BLOCKED_PATHS).toContain("/admin/*");
    expect(
      STATIC_SITEMAP_PAGES.some(({ path }) => path.includes("north-star")),
    ).toBe(false);
  });
});

