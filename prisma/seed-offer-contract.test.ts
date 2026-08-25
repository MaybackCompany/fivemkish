import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("subscription tier seed offer contract", () => {
  it("derives public tier descriptions and features from the canonical plan registry", () => {
    const source = readFileSync("prisma/seed.ts", "utf8");
    const tierSection = source.slice(
      source.indexOf("const tiers = ["),
      source.indexOf("// Delete Starter tier"),
    );

    expect(source).toContain("PUBLIC_PLAN_PAGES");
    expect(source).toContain('from "../src/lib/offer-pages.js"');
    expect(tierSection).toContain("PUBLIC_PLAN_PAGES.membership.features");
    expect(tierSection).toContain("PUBLIC_PLAN_PAGES.vip.features");
    expect(tierSection).toContain("PUBLIC_PLAN_PAGES.enterprise.features");
    expect(tierSection).not.toMatch(
      /cohorts|quasar ecosystem|weekly project reviews|free production vps|monthly 1-on-1/i,
    );
  });
});
