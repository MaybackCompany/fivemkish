import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getUpsellMapEntry,
  signLeadUpsell,
  type LeadUpsellTarget,
} from "@/lib/lead-upsell";

// POST /api/billing/lead-upsell/sign
// Body: { sourceProductId: string, targetSlug: string }
// Returns: { token, targetProductId, originalPrice, upsellPrice, expiresAt }
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      sourceProductId?: string;
      targetSlug?: string;
    };
    const { sourceProductId, targetSlug } = body;

    if (!sourceProductId || !targetSlug) {
      return NextResponse.json(
        { error: "sourceProductId and targetSlug are required" },
        { status: 400 },
      );
    }

    // 1. Source product must exist, be a lead product, and match the declared target slug.
    const source = await db.product.findUnique({
      where: { id: sourceProductId },
      select: {
        id: true,
        isLeadProduct: true,
        pathTag: true,
      },
    });

    if (!source || !source.isLeadProduct) {
      return NextResponse.json(
        { error: "Source product is not a lead product" },
        { status: 400 },
      );
    }

    const expectedTarget: LeadUpsellTarget | null = getUpsellMapEntry(
      source.pathTag,
    );

    if (!expectedTarget || expectedTarget.targetSlug !== targetSlug) {
      return NextResponse.json(
        { error: "Target slug does not match lead product path" },
        { status: 400 },
      );
    }

    // 2. User must have actually purchased the source lead product.
    const sourcePurchase = await db.purchase.findFirst({
      where: {
        userId,
        productId: source.id,
        status: "completed",
      },
      select: { id: true },
    });

    if (!sourcePurchase) {
      return NextResponse.json(
        { error: "No completed purchase found for source product" },
        { status: 403 },
      );
    }

    // 3. Target product must exist.
    const target = await db.product.findUnique({
      where: { slug: targetSlug },
      select: { id: true, price: true, isActive: true },
    });

    if (!target || !target.isActive) {
      return NextResponse.json(
        { error: "Target product not found or inactive" },
        { status: 404 },
      );
    }

    // 4. User must not have already purchased the target product.
    const existingTarget = await db.purchase.findFirst({
      where: {
        userId,
        productId: target.id,
        status: "completed",
      },
      select: { id: true },
    });

    if (existingTarget) {
      return NextResponse.json(
        { error: "Target product already purchased" },
        { status: 409 },
      );
    }

    // 5. Build + sign token (24h from now, clamped to 24h post source purchase).
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    const discountCents = expectedTarget.originalCents - expectedTarget.upsellCents;

    const token = signLeadUpsell({
      userId,
      sourceProductId: source.id,
      targetProductId: target.id,
      discountCents,
      upsellCents: expectedTarget.upsellCents,
      expiresAt,
    });

    return NextResponse.json({
      token,
      targetProductId: target.id,
      originalPrice: expectedTarget.originalCents,
      upsellPrice: expectedTarget.upsellCents,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  } catch (error) {
    console.error("POST /api/billing/lead-upsell/sign error:", error);
    return NextResponse.json(
      { error: "Failed to sign lead upsell" },
      { status: 500 },
    );
  }
}

