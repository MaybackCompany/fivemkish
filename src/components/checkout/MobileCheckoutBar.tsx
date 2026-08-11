"use client";

import { useState } from "react";
import { ChevronUp, Loader2, Lock, ShieldCheck } from "lucide-react";

// Sticky pay bar, checkout v3: fixed to the bottom on EVERY viewport, but
// only revealed while the in-flow pay button is scrolled off screen (the
// caller tracks that with an IntersectionObserver and passes `away`), so the
// primary CTA never doubles. Tapping the total expands line items + renewal.
// On the Stripe rail the CTA submits the payment form from outside it via
// the native `form` attribute; on the Whop rail the embed owns the pay
// button, so the bar scrolls to it instead.

export interface CheckoutLineItem {
  label: string;
  amount: string;
  tone?: "default" | "success";
}

export interface MobileCheckoutBarProps {
  totalLabel: string;
  totalAmount: string;
  lineItems: CheckoutLineItem[];
  renewalNote: string;
  guaranteeNote: string;
  /** id of the Stripe payment form this bar submits. */
  payFormId: string;
  method: "card" | "whop";
  payReady: boolean;
  paySubmitting: boolean;
  ctaLabel: string;
  /** True while the in-flow pay button is visible — hides the bar. */
  away?: boolean;
}

export function MobileCheckoutBar({
  totalLabel,
  totalAmount,
  lineItems,
  renewalNote,
  guaranteeNote,
  payFormId,
  method,
  payReady,
  paySubmitting,
  ctaLabel,
  away = false,
}: MobileCheckoutBarProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={`cv-bar${expanded ? " is-open" : ""}${away ? " is-away" : ""}`}
      aria-hidden={away}
    >
      <div className="cv-bar-inner">
        {expanded && (
          <div id="cv-bar-items" className="cv-bar-sheet">
            <div className="cv-lines">
              {lineItems.map((item) => (
                <div
                  key={item.label}
                  className={`cv-line${item.tone === "success" ? " is-positive" : ""}`}
                >
                  <span>{item.label}</span>
                  <span className="cv-amount">{item.amount}</span>
                </div>
              ))}
            </div>
            <p className="cv-renewal">{renewalNote}</p>
            <p className="cv-renewal flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              {guaranteeNote}
            </p>
          </div>
        )}

        <div className="cv-bar-row">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls="cv-bar-items"
            className="cv-bar-total rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            tabIndex={away ? -1 : 0}
          >
            <span className="cv-bar-label">
              {totalLabel}
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="cv-bar-amount block truncate">{totalAmount}</span>
          </button>

          {method === "card" ? (
            <button
              type="submit"
              form={payFormId}
              disabled={!payReady || paySubmitting}
              className="cv-bar-pay"
              tabIndex={away ? -1 : 0}
            >
              {paySubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Processing
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {ctaLabel}
                </>
              )}
            </button>
          ) : (
            <a
              href="#payment-area"
              className="cv-bar-pay"
              tabIndex={away ? -1 : 0}
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById("payment-area")
                  ?.scrollIntoView({ block: "start" });
              }}
            >
              Go to payment
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

