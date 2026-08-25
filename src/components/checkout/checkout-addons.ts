import type { LucideIcon } from "@/components/icons";

export interface OrderBumpProduct {
  id: string;
  title: string;
  description: string;
  /** Display fallback only; billing always resolves the accepted DB product. */
  price: number;
  worthCents?: number;
  icon?: LucideIcon;
}

// No product currently has both an approved public presentation and a
// checkout-specific display-price contract. Keep the compatibility exports
// empty so legacy consumers cannot re-publish retired offers. Billing still
// accepts a crafted add-on only when the canonical public-product gate and
// fulfillment checks both approve its live DB row.
export const ADDONS_BY_PATH: Record<string, OrderBumpProduct[]> = {
  server_owner: [],
  developer: [],
};

export const UNIVERSAL_ADDONS: OrderBumpProduct[] = [];
export const SCRIPT_BUILD_ADDONS: OrderBumpProduct[] = [];
