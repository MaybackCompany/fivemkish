import { describe, expect, it } from "vitest";
import { blogEditorialImage } from "./blog-images";

describe("blogEditorialImage", () => {
  it("keeps real covers and replaces visible generated OG placeholders", () => {
    expect(
      blogEditorialImage({ image: "/images/blog/real.webp", slug: "real", category: "Guides" }),
    ).toBe("/images/blog/real.webp");
    expect(
      blogEditorialImage({ image: "/api/og?title=Qbox", slug: "qbox-server-setup-guide", category: "Frameworks" }),
    ).toBe("/images/blog/qbox-framework-explained.webp");
    expect(
      blogEditorialImage({ image: null, slug: "unknown", category: "Security" }),
    ).toBe("/images/blog/fivem-anticheat-guide.webp");
  });
});
