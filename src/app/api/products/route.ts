import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// GET /api/products — public product listing with optional purchase status.
// Only returns products where membershipRequired=false. Member-only services
// are served from /api/services (sub-gated).
export async function GET() {
  try {
    const products = await db.product.findMany({
      // type "service" excluded: public add-on SKUs sell on /services (their
      // canonical surface) — this endpoint feeds the store grid.
      where: { isActive: true, membershipRequired: false, type: { not: "service" } },
      orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
    });

    // Optionally resolve session (null if not logged in)
    let purchasedProductIds: Set<string> = new Set();
    try {
      const session = await getSession();
      if (session?.user?.id) {
        const purchases = await db.purchase.findMany({
          where: { userId: session.user.id, status: "completed" },
          select: { productId: true },
        });
        purchasedProductIds = new Set(
          purchases.map((p) => p.productId).filter((id): id is string => Boolean(id)),
        );
      }
    } catch {
      // Session resolution failed — treat as anonymous
    }

    const result = products
      .map(publicProductPresentation)
      .filter((product): product is NonNullable<typeof product> => product !== null)
      .map((product) => ({
        id: product.id,
        title: product.title,
        slug: product.slug,
        description: product.description,
        price: product.price,
        type: product.type,
        coverImage: product.coverImage,
        pathTag: product.pathTag,
        powerUpCategory: product.powerUpCategory,
        outcomePromise: product.outcomePromise,
        isLeadProduct: product.isLeadProduct,
        purchased: purchasedProductIds.has(product.id),
      }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 },
    );
  }
}
