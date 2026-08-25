import { describe, expect, it } from "vitest";
import { AUDIENCE_OFFER_PAGES } from "./offer-pages";
import { PUBLIC_HUB_PAGES } from "./public-hubs";
import {
  STATIC_SITEMAP_PAGES,
  isPublicPagePath,
  liveLocalesForPath,
} from "./public-routes";

const requiredPages = [
  "/product",
  "/solutions",
  "/plans",
  "/for/server-owners",
  "/for/developers",
  "/for/tebex-sellers",
  "/for/existing-servers",
  "/plans/membership",
  "/plans/vip",
  "/plans/enterprise",
] as const;

describe("clean-launch public architecture", () => {
  it("defines the three navbar-accessible hubs and four audience pages", () => {
    expect(Object.values(PUBLIC_HUB_PAGES).map((page) => page.path)).toEqual([
      "/product",
      "/solutions",
      "/plans",
    ]);
    expect(Object.keys(AUDIENCE_OFFER_PAGES)).toEqual([
      "server-owners",
      "developers",
      "tebex-sellers",
      "existing-servers",
    ]);
  });

  it("routes the available AI capability to the live method instead of the retired tour", () => {
    const aiCard = PUBLIC_HUB_PAGES.product.sections
      .flatMap((section) => section.cards)
      .find((card) => card.title === "FiveMCoach AI");

    expect(aiCard).toMatchObject({
      href: "/#method",
      linkLabel: "See how FiveMCoach works",
    });
  });

  it("makes every approved commercial page anonymous and indexable", () => {
    const sitemapPaths = new Set(STATIC_SITEMAP_PAGES.map((page) => page.path));
    for (const path of requiredPages) {
      expect(isPublicPagePath(path), path).toBe(true);
      expect(sitemapPaths.has(path), path).toBe(true);
    }
  });

  it("launches public marketing content as English-only", () => {
    expect(liveLocalesForPath("/")).toEqual([]);
    for (const path of requiredPages) {
      expect(liveLocalesForPath(path), path).toEqual([]);
    }
  });
});
