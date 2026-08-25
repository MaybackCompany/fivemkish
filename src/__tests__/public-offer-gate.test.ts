import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function source(path: string) {
  return readFileSync(join(ROOT, path), "utf8");
}

describe("public commercial offer gate", () => {
  it("keeps public pricing on the charged Membership, VIP and Enterprise engine", () => {
    const pricing = source("src/components/landing-v2/pricing/FcPricing.tsx");

    expect(pricing).toContain('useTranslations("pricingPaths")');
    expect(pricing).toContain("resolvePrice");
    expect(pricing).toContain("resolveEnterprisePackage");
    expect(pricing).toContain("/checkout?tier=");
    expect(pricing).not.toContain('useTranslations("offerLanding.pricing")');
    expect(pricing).not.toContain("/sign-up?plan=membership");
  });

  it("uses the same public tier taxonomy in the support selector", () => {
    const locales = ["en", "es", "fr", "de", "pt-BR"];

    for (const locale of locales) {
      const messages = JSON.parse(source(`src/messages/${locale}.json`)) as {
        helpLevel: {
          paths: Record<"diy" | "withus" | "foryou", { tier: string }>;
        };
      };

      expect(messages.helpLevel.paths.diy.tier).toBe("Membership");
      expect(messages.helpLevel.paths.withus.tier).toBe("VIP");
      expect(messages.helpLevel.paths.foryou.tier).toBe("Enterprise");
    }
  });
});
