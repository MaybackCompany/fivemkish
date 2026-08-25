import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED_AUDIENCE_PATHS } from "@/lib/audience-path";
import {
  enterpriseApplicationHref,
  planCheckoutHref,
  resolveCheckoutAudience,
  resolveCheckoutJourneySource,
} from "@/lib/checkout-destinations";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

describe("public conversion integrity", () => {
  it("builds exact plan, cadence, audience, and source checkout URLs", () => {
    for (const audience of APPROVED_AUDIENCE_PATHS) {
      for (const [plan, tier] of [["membership", "pro"], ["vip", "elite"]] as const) {
        for (const billing of ["monthly", "yearly"] as const) {
          const checkout = new URL(
            `https://fivemcoach.com${planCheckoutHref(plan, billing, audience, "checkup")}`,
          );
          expect(checkout.pathname).toBe("/checkout");
          expect(checkout.searchParams.get("tier")).toBe(tier);
          expect(checkout.searchParams.get("billing")).toBe(billing);
          expect(checkout.searchParams.get("path")).toBe(audience);
          expect(checkout.searchParams.get("source")).toBe("checkup");
          expect(checkout.searchParams.has("email")).toBe(false);
        }
      }
    }
  });

  it("routes Enterprise through qualification with acquisition context", () => {
    expect(enterpriseApplicationHref("tebex_seller", "plan-enterprise")).toBe(
      "/apply?offer=enterprise&path=tebex_seller&source=plan-enterprise",
    );
  });

  it("fails unknown audience and attribution input closed", () => {
    expect(resolveCheckoutAudience("unknown")).toBe("server_owner");
    expect(resolveCheckoutAudience("entrepreneur")).toBe("tebex_seller");
    expect(planCheckoutHref("membership", "monthly", "server_owner", "bad source!"))
      .toBe("/checkout?tier=pro&billing=monthly&path=server_owner&source=direct");
    expect(resolveCheckoutJourneySource("bad source!")).toBeNull();
  });

  it("keeps checkup context functional without treating arbitrary sources as trusted", () => {
    expect(resolveCheckoutJourneySource("checkup")).toBe("checkup");
    expect(resolveCheckoutJourneySource("plan-vip")).toBeNull();

    const href = new URL(
      `https://fivemcoach.com${planCheckoutHref("vip", "yearly", "existing_server", "checkup")}`,
    );
    expect(href.searchParams.get("path")).toBe("existing_server");
    expect(href.searchParams.get("source")).toBe("checkup");
  });

  it("keeps canonical prices and fulfillment names bound to the destination tier", () => {
    expect(PUBLIC_PLAN_PAGES.membership.price?.monthlyMinor).toBe(4900);
    expect(PUBLIC_PLAN_PAGES.membership.price?.annualMinor).toBe(39900);
    expect(PUBLIC_PLAN_PAGES.vip.price?.monthlyMinor).toBe(19900);
    expect(PUBLIC_PLAN_PAGES.vip.price?.annualMinor).toBe(166900);
    expect(PUBLIC_PLAN_PAGES.membership.checkoutTier).toBe("pro");
    expect(PUBLIC_PLAN_PAGES.vip.checkoutTier).toBe("elite");
  });

  it("preserves all four audience paths through checkout and Stripe metadata", () => {
    const root = process.cwd();
    const checkout = readFileSync(join(root, "src/app/[locale]/checkout/CheckoutClient.tsx"), "utf8");
    const billing = readFileSync(join(root, "src/app/api/billing/intent/route.ts"), "utf8");

    expect(checkout).toContain("APPROVED_AUDIENCE_PATHS");
    expect(checkout).toContain("audiencePath: activeAudiencePath");
    expect(checkout).toContain("{ journeySource: checkoutJourneySource }");
    expect(billing).toContain("audiencePath?: AudiencePath");
    expect(billing).toContain("audiencePath: audiencePath");
    expect(billing).toContain("{ journeySource: checkoutJourneySource }");
    expect(billing).toContain("selectedAudiencePath: audiencePath");
  });

  it("keeps checkout recovery marketing opt-in explicit and unchecked", () => {
    const checkout = readFileSync(
      join(process.cwd(), "src/app/[locale]/checkout/CheckoutClient.tsx"),
      "utf8",
    );

    expect(checkout).toContain("const [marketingConsent, setMarketingConsent] = useState(false)");
    expect(checkout).toContain("marketingConsent,");
    expect(checkout).toContain('type="checkbox"');
    expect(checkout).not.toMatch(/type="checkbox"[\s\S]{0,240}?required/);
  });
});
