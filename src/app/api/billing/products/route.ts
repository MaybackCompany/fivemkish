import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// GET /api/billing/products — list active products (for product store page)
export async function GET() {
  try {
    const products = await db.product.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        price: true,
        type: true,
        stripePriceId: true,
        deliveryType: true,
        coverImage: true,
        pathTag: true,
        outcomePromise: true,
        accessGrantsJson: true,
        membershipRequired: true,
      },
    });

    const result = products.flatMap((product) => {
      const presented = publicProductPresentation(product);
      if (!presented) return [];
      return [{
        ...presented,
        accessGrants: JSON.parse(product.accessGrantsJson) as Array<{
          type: string;
          id?: string;
          value?: number;
        }>,
      }];
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("GET /api/billing/products error:", error);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 },
    );
  }
}
