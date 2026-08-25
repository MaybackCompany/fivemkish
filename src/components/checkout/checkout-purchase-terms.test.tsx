// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { CheckoutTrustSignals } from "./CheckoutTrustSignals";
import { MobileCheckoutBar } from "./MobileCheckoutBar";
import {
  checkoutProductPurchaseTerms,
  checkoutPurchaseTermsForTier,
} from "./purchase-terms";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
});

function render(ui: React.ReactNode): HTMLDivElement {
  const container = document.createElement("div");
  document.body.append(container);
  act(() => {
    root = createRoot(container);
    root.render(ui);
  });
  return container;
}

describe("checkout purchase terms", () => {
  it("maps canonical plan terms by legacy tier without leaking hands-on terms to Membership", () => {
    expect(checkoutPurchaseTermsForTier("pro")).toContain(
      "Membership billing, renewal, cancellation, and access terms",
    );
    expect(checkoutPurchaseTermsForTier("pro")).not.toContain(
      "VIP provides private guidance",
    );
    expect(checkoutPurchaseTermsForTier("elite")).toContain(
      "VIP provides private guidance and recurring reviews",
    );
    expect(checkoutPurchaseTermsForTier("elite")).not.toContain("Enterprise work");
    expect(checkoutPurchaseTermsForTier("enterprise")).toContain(
      "Enterprise work is limited to the written scope",
    );
    expect(checkoutPurchaseTermsForTier("enterprise")).not.toContain(
      "VIP provides private guidance",
    );
  });

  it.each(["product", "cart"] as const)(
    "renders neutral scope and refund terms for %s checkout",
    () => {
      const terms = checkoutProductPurchaseTerms();
      const container = render(
        <CheckoutTrustSignals purchaseTerms={terms} isSubscription={false} />,
      );

      expect(container.textContent).toContain("scope, delivery, and refund terms");
      expect(container.textContent).not.toContain("VIP provides private guidance");
      expect(container.textContent).not.toContain("Enterprise work");
    },
  );

  it("renders the supplied Membership terms in the expanded sticky payment bar", () => {
    const membershipTerms = checkoutPurchaseTermsForTier("pro");
    const container = render(
      <MobileCheckoutBar
        totalLabel="Total due today"
        totalAmount="€49.00"
        lineItems={[]}
        renewalNote="Renews monthly"
        guaranteeNote={membershipTerms}
        payFormId="payment-form"
        method="card"
        payReady
        paySubmitting={false}
        ctaLabel="Pay €49.00"
      />,
    );

    act(() => {
      container.querySelector<HTMLButtonElement>("button[aria-expanded]")?.click();
    });

    expect(container.textContent).toContain(membershipTerms);
    expect(container.textContent).not.toContain("VIP provides private guidance");
  });
});
