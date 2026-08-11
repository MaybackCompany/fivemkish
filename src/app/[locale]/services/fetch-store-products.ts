// Server-side fetch of the digital catalog (guides, courses, audits, bundles
// — Product rows with type != "service"). Shared by /services/digital (which
// RENDERS them) and /services (which only seeds the cart catalog with them so
// a returning visitor's persisted guide/bundle basket lines price correctly on
// first paint, before the client /api/products fetch lands).

import { db } from "@/lib/db";
import type { ShelfProduct } from "./ProductShelfCard";

export async function fetchStoreProducts(): Promise<ShelfProduct[]> {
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
  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    price: p.price,
    type: p.type,
    powerUpCategory: p.powerUpCategory,
    outcomePromise: p.outcomePromise ?? "",
    isLeadProduct: p.isLeadProduct,
    purchased: false,
  }));
}

