import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, grantLifetimeAccess } from "@/lib/stripe";
import { syncUserRoles } from "@/lib/discord-roles";
import { lifetimeUpgradePreview } from "@/lib/billing-credit";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

// Lifetime -> lifetime tier upgrades with upgrade credit (commerce Phase 1).
// GET  ?to=elite -> preview { eligible, creditMinor, listMinor, payMinor, currency }
// POST { to }    -> difference-priced Stripe Checkout Session. Entitlement is
//                   granted ONLY by the webhook (billing=lifetime metadata path);
//                   the redirect never grants. Original purchase is flipped to
//                   "superseded" by the webhook on completion.

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rate = await checkAuthRateLimit(
    "billing_write",
    authRateLimitKey(req, `user:${session.user.id}`),
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many billing requests. Please wait before trying again." },
      { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
    );
  }
  const toTier = req.nextUrl.searchParams.get("to") ?? "elite";
  const preview = await lifetimeUpgradePreview(session.user.id, toTier);
  return NextResponse.json(
    preview.fromTierName
      ? {
          ...preview,
          fromTierName: publicOfferLabelForLegacyPlanLabel(preview.fromTierName),
        }
      : preview,
  );
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const rate = await checkAuthRateLimit(
    "billing_write",
    authRateLimitKey(req, `user:${userId}`),
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many billing attempts. Please wait before trying again." },
      { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { to?: string };
  const toTierSlug = typeof body.to === "string" ? body.to : "elite";

  // Server-side preview is the source of truth — the client never sends amounts.
  const preview = await lifetimeUpgradePreview(userId, toTierSlug);
  if (!preview.eligible) {
    return NextResponse.json({ error: preview.reason ?? "Not eligible" }, { status: 400 });
  }

  const toTier = await db.subscriptionTier.findUnique({ where: { slug: toTierSlug } });
  if (!toTier) {
    return NextResponse.json({ error: "Target tier not found" }, { status: 400 });
  }
  const toTierName =
    publicOfferNameForLegacyTier(toTier.slug) ??
    publicOfferLabelForLegacyPlanLabel(toTier.name);
  const fromTierName = preview.fromTierName
    ? publicOfferLabelForLegacyPlanLabel(preview.fromTierName)
    : "your current plan";

  // Fully covered by credit (edge case): grant directly, no payment.
  if ((preview.payMinor ?? 0) <= 0) {
    await grantLifetimeAccess(userId, toTier.id);
    void syncUserRoles(userId);
    await db.purchase.update({
      where: { id: preview.fromPurchaseId as string },
      data: { status: "superseded" },
    });
    return NextResponse.json({ granted: true });
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true, email: true },
  });

  const stripe = getStripeInstance();
  const checkout = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      ...(user?.stripeCustomerId
        ? { customer: user.stripeCustomerId }
        : { customer_email: user?.email ?? undefined }),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: (preview.currency as string).toLowerCase(),
            unit_amount: preview.payMinor,
            product_data: {
              name: `${toTierName} Lifetime upgrade`,
              description: `Your ${fromTierName} lifetime payment is credited against the ${toTierName} price.`,
            },
          },
        },
      ],
      success_url: `${SITE_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE_URL}/account?upgrade=cancelled`,
      metadata: {
        userId,
        tierId: toTier.id,
        tierSlug: toTier.slug,
        billing: "lifetime",
        kind: "tier_upgrade",
        fromPurchaseId: preview.fromPurchaseId as string,
        creditMinor: String(preview.creditMinor),
      },
    },
    { idempotencyKey: `tierup_${userId}_${toTierSlug}_${preview.fromPurchaseId}` },
  );

  return NextResponse.json({ url: checkout.url });
}
