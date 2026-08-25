import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

// GET /api/billing/verify-grant?tier=slug
// The success page's free-grant state used to trust URL params alone, so
// /checkout/success?free=1&tier=elite rendered a success screen for anyone.
// This verifies the logged-in user actually holds the claimed access.

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const tierSlug = req.nextUrl.searchParams.get("tier") ?? "";
  const [user, tier] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { isLifetime: true, permissionLevel: true },
    }),
    tierSlug
      ? db.subscriptionTier.findUnique({
          where: { slug: tierSlug },
          select: { permissionLevel: true, name: true, slug: true },
        })
      : Promise.resolve(null),
  ]);

  const ok = Boolean(
    user?.isLifetime && (!tier || (user.permissionLevel ?? 0) >= tier.permissionLevel),
  );
  const tierName = tier
    ? publicOfferNameForLegacyTier(tier.slug) ??
      publicOfferLabelForLegacyPlanLabel(tier.name)
    : null;
  return NextResponse.json({ ok, tierName });
}
