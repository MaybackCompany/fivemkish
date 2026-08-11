"use client";

// Two-leg "basket" checkout step banner (docs/DECISIONS.md "Marketplace"
// basket-scope lock): Stripe cannot mix a subscription and a one-time
// PaymentIntent, so a basket holding both a membership and one-time items
// checks out as coordinated SEQUENTIAL legs — leg 1 = the existing cart
// PaymentIntent flow, leg 2 = the existing tier-subscription flow, unchanged.
// This component is purely presentational; CheckoutClient owns the leg
// transition itself (returnUrl swap on leg-1 success + clearing the
// product-cart lines while keeping the membership line for leg 2).

export interface CheckoutStepBannerProps {
  leg: 1 | 2;
  /** One-line summary of the OTHER leg — not-yet-active on leg 1, already-paid on leg 2. */
  otherLegSummary: string;
}

export function CheckoutStepBanner({ leg, otherLegSummary }: CheckoutStepBannerProps) {
  return (
    <div className="mx-auto mb-6 flex max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-border bg-card px-4 py-3 text-[12px]">
      <span className="font-semibold text-foreground">
        Step {leg} of 2 &middot; {leg === 1 ? "one-time items" : "your membership"}
      </span>
      <span className="text-muted-foreground">{otherLegSummary}</span>
    </div>
  );
}

export default CheckoutStepBanner;

