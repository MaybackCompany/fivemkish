import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Enterprise checkout package presentation", () => {
  it("renders the reviewed build-package contract instead of legacy outcome claims", () => {
    const source = readFileSync(
      new URL("../../app/[locale]/checkout/CheckoutClient.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain("publicBuildPackage");
    expect(source).not.toMatch(
      /Get live\. We install|Get players\. Branding|player funnel|Stand out\. Full build/i,
    );
  });
});
