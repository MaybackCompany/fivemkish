export const dynamic = "force-dynamic";

import UpsellClient from "./UpsellClient";
import "../checkout-theme.css";

// Same .checkout-brand scope as the buy screen so the upsell reads as one funnel.
export default function CheckoutUpsellPage() {
  return (
    <div className="checkout-brand">
      <UpsellClient />
    </div>
  );
}

