export const dynamic = "force-dynamic";

import SuccessClient from "./SuccessClient";
import "../checkout-theme.css";

// Same .checkout-brand scope as the buy screen so success reads as one funnel.
export default function CheckoutSuccessPage() {
  return (
    <div className="checkout-brand">
      <SuccessClient />
    </div>
  );
}

