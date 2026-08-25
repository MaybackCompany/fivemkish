// Server-side fetch of the digital catalog (guides, courses, audits, bundles
// — Product rows with type != "service"). Shared by /services/digital (which
// RENDERS them) and /services (which only seeds the cart catalog with them so
// a returning visitor's persisted guide/bundle basket lines price correctly on
// first paint, before the client /api/products fetch lands).

import { db } from "@/lib/db";
import { publicProductPresentation } from "@/lib/public-product-catalog";
import type { ShelfProduct } from "./ProductShelfCard";

export async function fetchStoreProducts(): Promise<ShelfProduct[]> {
  // `db` is intentionally a throwing proxy when DATABASE_URL is absent. The
  // public catalog can render its existing empty/recovery state without a DB,
  // so bail out before evaluating the proxy in local and preview environments.
  if (!process.env.DATABASE_URL) return [];
  const rows = await db.product
    .findMany({
      where: { isActive: true, membershipRequired: false, type: { not: "service" } },
      orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        price: true,
        type: true,
        powerUpCategory: true,
        outcomePromise: true,
        isLeadProduct: true,
      },
    })
    .catch(() => []);
  return rows
    .map((p) => publicProductPresentation({ ...p, outcomePromise: p.outcomePromise ?? "" }))
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .map((p) => ({ ...p, purchased: false }));
}
