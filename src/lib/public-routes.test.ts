import { describe, expect, it } from "vitest";

import {
  PRIVATE_PATHS,
  ROBOTS_BLOCKED_PATHS,
  STATIC_SITEMAP_PAGES,
  isIndexableAcquisitionPath,
  isNoindexRoutePath,
  isPublicPagePath,
  isRobotsBlockedPath,
  matchesRoutePattern,
  resolveRouteDisposition,
} from "@/lib/public-routes";

const APPROVED_STATIC_INDEX_PATHS = [
  "",
  "/product",
  "/solutions",
  "/plans",
  "/affiliates",
  "/contact",
  "/about",
  "/authors",
  "/partners",
  "/careers",
  "/socials",
  "/customer-stories",
  "/sample-audit",
  "/services",
  "/school",
  "/for/server-owners",
  "/for/developers",
  "/for/tebex-sellers",
  "/for/existing-servers",
  "/plans/membership",
  "/plans/vip",
  "/plans/enterprise",
  "/blog",
  "/authors/kishi",
];

describe("public route policy", () => {
  it("keeps the static sitemap on the approved acquisition graph", () => {
    expect(STATIC_SITEMAP_PAGES.map(({ path }) => path)).toEqual(
      APPROVED_STATIC_INDEX_PATHS,
    );
    for (const rawPath of APPROVED_STATIC_INDEX_PATHS) {
      const path = rawPath || "/";
      expect(isPublicPagePath(path)).toBe(true);
      expect(isNoindexRoutePath(path)).toBe(false);
      expect(isIndexableAcquisitionPath(path)).toBe(true);
    }
  });

  it("allows only launch-approved static articles by default", () => {
    expect(isIndexableAcquisitionPath("/blog/best-fivem-anticheat-2026")).toBe(true);
    expect(isIndexableAcquisitionPath("/blog/how-to-debug-fivem")).toBe(false);
    expect(
      isIndexableAcquisitionPath(
        "/blog/fivem-server-hardware-requirements-by-player-count",
      ),
    ).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/fivem-server-statistics")).toBe(
      false,
    );
    expect(isIndexableAcquisitionPath("/blog/fivem-coach-pricing")).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/quasar-fivem")).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/category")).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/authors")).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/tag")).toBe(false);
    expect(isIndexableAcquisitionPath("/blog/category/server-owners")).toBe(false);
  });

  it("does not let generic dynamic evidence publish the reserved statistics candidate", () => {
    expect(
      resolveRouteDisposition("/blog/fivem-server-statistics", {
        indexEvidence: "approved-dynamic-blog",
      }),
    ).toEqual({ disposition: "noindex" });
  });

  it("noindexes public funnels without hiding their noindex directive", () => {
    for (const path of [
      "/apply",
      "/booked",
      "/checkout/success",
      "/forgot-password",
      "/store/example",
      "/school/track/server-owner",
      "/classroom/example",
    ]) {
      expect(isNoindexRoutePath(path)).toBe(true);
      expect(isRobotsBlockedPath(path)).toBe(false);
    }
  });

  it("hard-blocks truly private application surfaces", () => {
    for (const path of [
      "/admin/blog",
      "/account",
      "/affiliates/dashboard",
      "/api/leads",
      "/dashboard",
      "/services/tickets",
      "/settings/notifications",
      "/toolkit",
    ]) {
      expect(isNoindexRoutePath(path)).toBe(true);
      expect(isRobotsBlockedPath(path)).toBe(true);
    }

    expect(isPublicPagePath("/services")).toBe(true);
    expect(isPublicPagePath("/services/tickets")).toBe(false);
    expect(isPublicPagePath("/services/tickets/example")).toBe(false);
    // The public redirect boundary for this route lives in its page, so it must
    // remain anonymously reachable even though its data is private + noindex.
    expect(isPublicPagePath("/affiliates/dashboard")).toBe(true);
  });

  it("uses exact paths unless a pattern explicitly ends in a wildcard", () => {
    expect(matchesRoutePattern("/apply", "/apply")).toBe(true);
    expect(matchesRoutePattern("/apply/complete", "/apply")).toBe(false);
    expect(matchesRoutePattern("/checkout/success", "/checkout*")).toBe(true);
    expect(PRIVATE_PATHS).toContain("/checkout*");
    expect(ROBOTS_BLOCKED_PATHS).not.toContain("/checkout*");
  });

  it("matches public prefixes only at segment boundaries", () => {
    expect(isPublicPagePath("/plans/membership")).toBe(true);
    expect(isPublicPagePath("/plansfoo")).toBe(false);
    expect(isPublicPagePath("/blogroll")).toBe(false);
    expect(isPublicPagePath("/schoolhouse")).toBe(false);
  });
});
