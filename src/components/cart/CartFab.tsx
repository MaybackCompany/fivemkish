"use client";

// Reusable basket FAB for /store and /services. Global tokens, see
// CartDrawer.tsx header comment for why (not lv2/dc-scoped classes).

import { ShoppingCart } from "lucide-react";

export interface CartFabProps {
  count: number;
  totalLabel: string;
  open: boolean;
  onOpen: () => void;
  /**
   * True when the basket holds a membership line and zero product lines —
   * `totalLabel` is computed from product lines only, so it would otherwise
   * render a nonsense "1 · $0.00" for a membership-only basket (BUG C /
   * F22). Drops the money amount and shows a plain "View basket" label
   * instead; once a product line is added, the product total is accurate
   * again and this prop should read false.
   */
  membershipOnly?: boolean;
  /**
   * False while catalog pricing (the product/service fetch the basket total
   * is computed from) has not resolved yet — showing `totalLabel` then would
   * render a bogus "$0.00" for a real nonzero-count basket. Defaults true
   * (existing callers with resolved pricing are unaffected).
   */
  pricingReady?: boolean;
}

export function CartFab({ count, totalLabel, open, onOpen, membershipOnly, pricingReady = true }: CartFabProps) {
  if (count === 0 || open) return null;
  const label = membershipOnly ? "View basket" : pricingReady ? `View cart · ${totalLabel}` : "View cart";
  return (
    <button
      onClick={onOpen}
      className="fixed bottom-5 right-5 z-[45] inline-flex h-[54px] items-center gap-3 rounded-2xl bg-primary pl-5 pr-2.5 font-semibold text-primary-foreground shadow-lg"
    >
      <ShoppingCart className="h-[19px] w-[19px]" />
      <span className="text-[14px]">{label}</span>
      <span className="grid h-[26px] min-w-[26px] place-items-center rounded-lg bg-primary-foreground px-1.5 text-[13px] font-bold text-primary">
        {count}
      </span>
    </button>
  );
}

export default CartFab;

