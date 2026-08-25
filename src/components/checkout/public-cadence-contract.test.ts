import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("public checkout cadence contract", () => {
  it("offers and accepts only monthly or yearly for new Membership/VIP checkout", () => {
    const client = readFileSync("src/app/[locale]/checkout/CheckoutClient.tsx", "utf8");
    const optionBuilder = client.slice(
      client.indexOf("function getBillingOptions"),
      client.indexOf("// Two-Step Checkout"),
    );

    expect(client).toContain(
      'const VALID_BILLINGS = new Set<BillingPeriod>(["monthly", "yearly"]);',
    );
    expect(optionBuilder).not.toContain('period: "quarterly"');
    expect(optionBuilder).not.toContain('period: "lifetime"');
  });

  it("does not recreate or advertise retired quarterly and lifetime offers", () => {
    const seed = readFileSync("prisma/seed.ts", "utf8");
    const tierSeed = seed.slice(
      seed.indexOf("const tiers = ["),
      seed.indexOf("// Delete Starter tier"),
    );
    const setupStripe = readFileSync("scripts/setup-stripe.ts", "utf8");
    const setupTiers = setupStripe.slice(
      setupStripe.indexOf("const TIERS:"),
      setupStripe.indexOf("// ─── Helpers"),
    );
    const rebuild = readFileSync("scripts/rebuild-stripe-prices.ts", "utf8");
    const rebuildPlans = rebuild.slice(
      rebuild.indexOf("const PLANS:"),
      rebuild.indexOf("// ─── Helpers"),
    );
    const bannerSlot = readFileSync("src/components/billing/BillingBannerSlot.tsx", "utf8");
    const checkoutReturn = readFileSync("src/app/[locale]/checkout/return/ReturnClient.tsx", "utf8");
    const checkoutSuccess = readFileSync("src/app/[locale]/checkout/success/SuccessClient.tsx", "utf8");

    expect(tierSeed).not.toMatch(/lifetimePrice:\s*[1-9]/);
    expect(setupTiers).not.toMatch(/Quarterly|Lifetime/);
    expect(rebuildPlans).not.toMatch(/quarterly|lifetime/i);
    expect(bannerSlot).not.toMatch(/LifetimeUpsell|lifetime-cta/);
    expect(`${checkoutReturn}\n${checkoutSuccess}`).not.toMatch(
      /check your email (?:for confirmation|or contact support)/i,
    );
  });
});
