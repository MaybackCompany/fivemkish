import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckoutSummaryCard } from "./CheckoutSummaryCard";
import { checkoutPurchaseTermsForTier } from "./purchase-terms";

describe("CheckoutSummaryCard public offer names", () => {
  it.each(["Membership", "VIP", "Enterprise"])(
    "renders %s exactly once as the offer heading",
    (tierName) => {
      const html = renderToStaticMarkup(
        <CheckoutSummaryCard
          tierName={tierName}
          tierDescription="Canonical offer description"
          features={[]}
          tierPriceCents={4_900}
          addons={[]}
          billedTodayCents={4_900}
          isTrial={false}
          periodLabel="Billed monthly"
          listPriceCents={null}
          promoCode={null}
          discountCents={0}
          renewalNote="Canonical renewal note"
          currency="EUR"
          purchaseTerms={checkoutPurchaseTermsForTier(
            tierName === "Membership"
              ? "pro"
              : tierName === "VIP"
                ? "elite"
                : "enterprise",
          )}
        />,
      );

      expect(html).toContain(`class="cv-summary-tier">${tierName}</div>`);
      expect(html).not.toContain(`${tierName} Membership`);
      expect(html.match(new RegExp(`>${tierName}<`, "g"))).toHaveLength(1);
    },
  );

  it.each([
    ["Membership", "pro", "Membership billing, renewal, cancellation, and access terms", "VIP provides private guidance"],
    ["VIP", "elite", "VIP provides private guidance and recurring reviews", "Enterprise work is limited"],
    ["Enterprise", "enterprise", "Enterprise work is limited to the written scope", "VIP provides private guidance"],
  ] as const)("renders only the transaction-specific %s purchase terms", (tierName, tier, expected, excluded) => {
    const html = renderToStaticMarkup(
      <CheckoutSummaryCard
        tierName={tierName}
        tierDescription="Canonical offer description"
        features={[]}
        tierPriceCents={4_900}
        addons={[]}
        billedTodayCents={4_900}
        isTrial={false}
        periodLabel="Billed monthly"
        listPriceCents={null}
        promoCode={null}
        discountCents={0}
        renewalNote="Canonical renewal note"
        currency="EUR"
        purchaseTerms={checkoutPurchaseTermsForTier(tier)}
      />,
    );

    expect(html).toContain(expected);
    expect(html).not.toContain(excluded);
  });
});
