import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LEGACY_GONE_PATHS,
  LEGACY_GONE_PREFIXES,
  LEGACY_PAGE_PATHS,
} from "@/lib/legacy-redirects";

describe("clean-launch legacy route policy", () => {
  it("redirects only exact routes with legitimate equivalents", () => {
    expect(LEGACY_PAGE_PATHS["/pricing"]).toBe("/plans");
    expect(LEGACY_PAGE_PATHS["/about"]).toBeUndefined();
    expect(LEGACY_PAGE_PATHS["/about-us"]).toBe("/about");
    expect(LEGACY_PAGE_PATHS["/company-information"]).toBe("/about");
    expect(LEGACY_PAGE_PATHS["/learn/how-to-start-a-fivem-server"]).toBe(
      "/blog/7-day-fivem-server-launch-playbook",
    );
    expect(LEGACY_PAGE_PATHS["/resources/server-launch-checklist"]).toBe(
      "/blog/7-day-fivem-server-launch-playbook",
    );
    expect(LEGACY_PAGE_PATHS["/services/server-audit"]).toBe("/sample-audit");
    expect(LEGACY_PAGE_PATHS["/blog/fivem-coach-pricing"]).toBe("/plans");
    expect(LEGACY_PAGE_PATHS["/blog/fivem-coach-memberships"]).toBe("/plans");
    expect(LEGACY_PAGE_PATHS["/blog/fivem-coach-features"]).toBe("/product");
    expect(LEGACY_PAGE_PATHS["/blog/fivem-coach-who-its-for"]).toBe("/solutions");
    expect(LEGACY_PAGE_PATHS["/resources"]).toBeUndefined();
    expect(LEGACY_PAGE_PATHS["/compare/youtube"]).toBeUndefined();
  });

  it("returns gone for broad, thin, or misleading retired routes", () => {
    expect(LEGACY_GONE_PATHS.has("/resources")).toBe(true);
    expect(LEGACY_GONE_PATHS.has("/compare/youtube")).toBe(true);
    expect(LEGACY_GONE_PATHS.has("/fivem-server-for-sale")).toBe(true);
    expect(LEGACY_GONE_PATHS.has("/best-fivem-scripts")).toBe(true);
    expect(LEGACY_GONE_PATHS.has("/headless/fivem-servers")).toBe(true);
    expect(LEGACY_GONE_PREFIXES).toEqual(
      expect.arrayContaining(["/learn/", "/resources/", "/compare/"]),
    );
  });

  it("keeps redirect and gone targets disjoint and serves an explicit 410", () => {
    for (const path of LEGACY_GONE_PATHS) {
      expect(LEGACY_PAGE_PATHS[path]).toBeUndefined();
    }

    const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    expect(proxy).toContain("resolveLegacyRequest(pathname, req.nextUrl.search)");
    expect(proxy).toContain('legacyRequest?.disposition === "gone"');
    expect(proxy).toContain("status: 410");
    expect(proxy).toContain('"X-Robots-Tag": "noindex"');
  });

  it("does not keep an independent Next.js redirect registry", () => {
    const nextConfig = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(nextConfig).not.toMatch(/source:\s*"\/(?:cohort|games|members)/);
  });
});
