import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { opinlyAnonIdMetadata } from "@/lib/opinly-purchase";

describe("Opinly checkout metadata consent boundary", () => {
  it("fails closed without explicit analytics consent", () => {
    expect(opinlyAnonIdMetadata("anon-visitor")).toEqual({});
    expect(opinlyAnonIdMetadata("anon-visitor", false)).toEqual({});
  });

  it("carries both the anon id and consent marker after acceptance", () => {
    expect(opinlyAnonIdMetadata("anon-visitor", true)).toEqual({
      opinlyAnonId: "anon-visitor",
      opinlyConsent: "accepted",
    });
  });

  it("requires the consent-cookie result at every one-time checkout metadata boundary", () => {
    for (const route of [
      "src/app/api/billing/intent/route.ts",
      "src/app/api/billing/products/intent/route.ts",
      "src/app/api/billing/cart-checkout/route.ts",
    ]) {
      const source = readFileSync(route, "utf8");
      expect(source).toContain("analyticsConsentAccepted");
      expect(source).toMatch(
        /opinlyAnonIdMetadata\([^)]*,\s*analyticsConsentAccepted\)/,
      );
      expect(source).not.toMatch(/opinlyAnonIdMetadata\([^,)]*\)/);
    }
  });
});
