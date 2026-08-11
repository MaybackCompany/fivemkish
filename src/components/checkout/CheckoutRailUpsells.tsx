"use client";

import { Check, type LucideIcon } from "lucide-react";

// Quiet "Add to your order" block for the checkout right rail. Compact toggle
// rows (NOT promo cards) so the real add-ons sit below the order summary without
// competing with the primary Pay action. Each row drives the SAME checkedAddons
// set + handleBumpToggle wiring as the in-cart bump, so the summary, the deferred
// charge amount, and the server-side orderBumpProductIds all stay in sync.
//
// Items must map to real Product.slug records (see checkout-addons.ts); the
// charge is always resolved server-side from the live Stripe price.

export interface RailUpsellItem {
  id: string;
  title: string;
  /** Display price in the buyer's currency, e.g. "€150". */
  priceLabel: string;
  /** Optional struck-through "worth" anchor, e.g. "€450". */
  worthLabel: string | null;
  checked: boolean;
  icon?: LucideIcon;
}

interface CheckoutRailUpsellsProps {
  items: RailUpsellItem[];
  /** True while an intent is being re-minted — block toggles to avoid races. */
  disabled?: boolean;
  onToggle: (id: string) => void;
}

export function CheckoutRailUpsells({
  items,
  disabled = false,
  onToggle,
}: CheckoutRailUpsellsProps) {
  if (items.length === 0) return null;

  return (
    <section className="cv-addons" aria-label="Add to your order">
      <h3 className="cv-addons-title">Add to your order</h3>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            aria-pressed={item.checked}
            onClick={() => onToggle(item.id)}
            className={`cv-addon${item.checked ? " is-checked" : ""}`}
          >
            <span className="cv-addon-check" aria-hidden="true">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
            {Icon ? (
              <span className="cv-addon-ico" aria-hidden="true">
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            <span className="cv-addon-body">
              <span className="cv-addon-title">{item.title}</span>
              <span className="cv-addon-price-line">
                {item.worthLabel ? (
                  <s className="cv-addon-was">{item.worthLabel}</s>
                ) : null}
                <span className="cv-addon-price">{item.priceLabel}</span>
              </span>
            </span>
          </button>
        );
      })}
    </section>
  );
}

