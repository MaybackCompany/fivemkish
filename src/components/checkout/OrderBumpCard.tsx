"use client";

import type { OrderBumpProduct } from "./checkout-addons";

// The single pre-payment order bump, checkout v3 skin: dashed border that
// fills in (solid accent) when added — the classic ThriveCart mechanic in a
// calm SaaS coat. Whole card is one labelled checkbox; the visible check box
// is custom-drawn, the real input stays for keyboard + screen readers.

export interface OrderBumpCardProps {
  addon: OrderBumpProduct;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  /** Display price, already currency-formatted by the caller. */
  priceLabel: string;
  /** "Worth {value} separately" line, already formatted. Null hides the line. */
  worthLabel?: string | null;
}

export function OrderBumpCard({
  addon,
  checked,
  disabled,
  onToggle,
  priceLabel,
  worthLabel = null,
}: OrderBumpCardProps) {
  return (
    <label
      className={`cv-bump cursor-pointer${checked ? " is-checked" : ""}${disabled ? " is-disabled" : ""}`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        disabled={disabled}
        className="sr-only"
        aria-label={`Add ${addon.title} for ${priceLabel}`}
      />
      <span className="cv-bump-check" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.5 6.2 L5 8.7 L9.5 3.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="cv-bump-body">
        <span className="cv-bump-title-line">
          <span className="cv-bump-title">Yes, add the {addon.title}</span>
          <span className="cv-bump-tag">ONE-TIME · CHECKOUT ONLY</span>
        </span>
        <span className="cv-bump-desc">{addon.description}</span>
        <span className="cv-bump-desc" style={{ marginTop: 4, fontWeight: 600 }}>
          {worthLabel
            ? `Worth ${worthLabel} separately.`
            : "Only at checkout. Not sold separately on the store."}
        </span>
      </span>
      <span className="cv-bump-price">{checked ? `Added · ${priceLabel}` : `+${priceLabel}`}</span>
    </label>
  );
}

