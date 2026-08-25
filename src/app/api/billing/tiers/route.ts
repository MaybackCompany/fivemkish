import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { PRICING } from "@/lib/pricing-matrix";
import {
  PUBLIC_PLAN_PAGES,
  type PublicPlanPage,
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

function canonicalPlanForTier(slug: string): PublicPlanPage | null {
  if (slug === "pro") return PUBLIC_PLAN_PAGES.membership;
  if (slug === "elite") return PUBLIC_PLAN_PAGES.vip;
  if (slug === "enterprise") return PUBLIC_PLAN_PAGES.enterprise;
  return null;
}

function legacyFeatures(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string")
      ? parsed
      : [];
  } catch {
    return [];
  }
}

// GET /api/billing/tiers — list active subscription tiers
// ?all=true returns all tiers (for checkout/admin), otherwise only visible ones
export async function GET(request: NextRequest) {
  try {
    const showAll = request.nextUrl.searchParams.get("all") === "true";

    const tiers = await db.subscriptionTier.findMany({
      where: {
        isActive: true,
        ...(showAll ? {} : { visible: true }),
      },
      orderBy: { position: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        price: true,
        yearlyPrice: true,
        quarterlyPrice: true,
        lifetimePrice: true,
        permissionLevel: true,
        featuresJson: true,
        trialDays: true,
        isHighlighted: true,
        visible: true,
        position: true,
      },
    });

    // Canonical USD prices come from the PRICING matrix (which equals the Stripe
    // charge — verified by scripts/billing-integrity.ts), NEVER the DB columns,
    // which drift. Serving PRICING here makes "shown == charged" structural: no
    // consumer of this endpoint can render a stale price. DB columns are used
    // only as a fallback for a slug not present in the matrix. Consumers localize
    // the raw minor-unit prices via formatMinorUnits; the old USD-only
    // *Formatted strings had no readers and were dropped.
    const result = tiers.map((tier) => {
      const m = PRICING[tier.slug as keyof typeof PRICING] as
        | { monthly: { USD: number }; yearly: { USD: number }; quarterly?: { USD: number }; lifetime?: { USD: number } }
        | undefined;
      const price = m?.monthly.USD ?? tier.price;
      const yearlyPrice = m?.yearly.USD ?? tier.yearlyPrice;
      const canonicalPlan = canonicalPlanForTier(tier.slug);
      const features = canonicalPlan?.features ?? legacyFeatures(tier.featuresJson);
      return {
        ...tier,
        name:
          publicOfferNameForLegacyTier(tier.slug) ??
          publicOfferLabelForLegacyPlanLabel(tier.name),
        description: canonicalPlan?.cardDescription ?? tier.description,
        price,
        yearlyPrice,
        quarterlyPrice: m?.quarterly?.USD ?? tier.quarterlyPrice,
        lifetimePrice: m?.lifetime?.USD ?? tier.lifetimePrice,
        featuresJson: JSON.stringify(features),
        features,
        monthlySavingsPercent:
          yearlyPrice && price ? Math.round((1 - yearlyPrice / (price * 12)) * 100) : null,
      };
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("GET /api/billing/tiers error:", error);
    return NextResponse.json(
      { error: "Failed to fetch subscription tiers" },
      { status: 500 },
    );
  }
}
