// Coverage invariant for the storefront redesign presentation layer: every
// public catalog SKU renders on exactly ONE surface (plain grid card, variant
// picker option, or retainer comparison plan) — no orphan SKU a buyer can
// never reach, no SKU sold twice on the same page.

import { describe, expect, it } from "vitest";
import { CATEGORY_ORDER, STOREFRONT } from "@/lib/service-catalog";
import {
  DISPLAY_GROUPS,
  RETAINER_COMPARE,
  RETAINER_SLUGS,
  VARIANT_GROUPS,
  VARIANT_SLUGS,
  COPY_OVERRIDES,
} from "./storefront-presentation";

describe("storefront presentation coverage", () => {
  it("maps every locked catalog category into exactly one display group", () => {
    const mapped = DISPLAY_GROUPS.flatMap((g) => g.categories);
    expect([...mapped].sort()).toEqual([...CATEGORY_ORDER].sort());
    expect(new Set(mapped).size).toBe(mapped.length);
  });

  it("renders every public SKU on exactly one surface", () => {
    const catalogSlugs = Object.keys(STOREFRONT);
    for (const slug of catalogSlugs) {
      const surfaces = [
        VARIANT_SLUGS.has(slug),
        RETAINER_SLUGS.has(slug),
      ].filter(Boolean).length;
      // 0 special surfaces -> plain grid (the default render path); more than
      // one special surface would double-sell the SKU.
      expect(surfaces, `${slug} claimed by ${surfaces} special surfaces`).toBeLessThanOrEqual(1);
    }
  });

  it("variant and retainer slugs all exist in the catalog", () => {
    for (const slug of [...VARIANT_SLUGS, ...RETAINER_SLUGS]) {
      expect(STOREFRONT[slug], `${slug} missing from STOREFRONT`).toBeDefined();
    }
  });

  it("every variant slug is a fixed-price checkout SKU", () => {
    // VariantServiceCard always renders an add-to-basket CTA and applies the
    // member rate on checkout SKUs; a book/hourly/monthly SKU inside a picker
    // would create a cart path with a discount enforced nowhere.
    for (const slug of VARIANT_SLUGS) {
      expect(STOREFRONT[slug].cta, `${slug} must be cta:"checkout"`).toBe("checkout");
      expect(STOREFRONT[slug].priceMode, `${slug} must be fixed-price`).toBe("fixed");
    }
  });

  it("variant groups default to one of their own options", () => {
    for (const g of VARIANT_GROUPS) {
      expect(g.options.map((o) => o.slug)).toContain(g.defaultSlug);
    }
  });

  it("retainer comparison covers the whole monthly-support category", () => {
    const monthly = Object.entries(STOREFRONT)
      .filter(([, meta]) => meta.category === "monthly-support")
      .map(([slug]) => slug);
    expect([...RETAINER_SLUGS].sort()).toEqual(monthly.sort());
  });

  it("copy overrides only reference real catalog slugs", () => {
    for (const slug of Object.keys(COPY_OVERRIDES)) {
      expect(STOREFRONT[slug], `${slug} override has no catalog row`).toBeDefined();
    }
  });

  it("copy overrides contain no em-dashes or emoji", () => {
    const text = JSON.stringify(COPY_OVERRIDES) + JSON.stringify(VARIANT_GROUPS) + JSON.stringify(DISPLAY_GROUPS) + JSON.stringify(RETAINER_COMPARE);
    expect(text).not.toMatch(/—/);
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});

