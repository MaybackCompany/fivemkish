import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(file, "utf8");

describe("release evidence regressions", () => {
  it("requires an exact local final URL for every crawled canonical", () => {
    const crawl = source("scripts/seo-crawl.mjs");
    expect(crawl).toContain("new URL(base).hostname");
    expect(crawl).toContain('parsed.port = ""');
    expect(crawl).toContain("row.finalUrl !== row.url");
  });

  it("requires protected routes to reach the exact local sign-in callback", () => {
    const browser = source("scripts/clean-launch-browser-qa.ts");
    expect(browser).toContain('destination.pathname !== "/sign-in"');
    expect(browser).toContain('destination.searchParams.get("callbackUrl") !== requested');
    expect(browser).toContain("destination.origin !== new URL(origin).origin");
  });
});
