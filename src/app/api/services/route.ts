import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMembership, entitlementsFor } from "@/lib/access-control";
import { getSession } from "@/lib/permissions";
import { resolveBillingTier } from "@/lib/billing-tier";

// GET /api/services
//
// The services catalog has two audiences since 2026-07-10 (DECISIONS "Services
// + add-ons"): PUBLIC add-on SKUs (Product.membershipRequired=false, type
// "service") that anyone — including logged-out visitors — can see and buy via
// guest checkout, and MEMBER services (membershipRequired=true) that require
// the canonical entitlement (requireMembership: Builder+, lifetime, OR admin —
// never a raw subscription check; lifetime + admin have no sub row).
//
// Response: `services` always contains what this caller may buy; `gated: true`
// now means "the member-only catalog is hidden" (the UI shows an upsell strip),
// NOT "hide the whole page".

export async function GET() {
  const memberSession = await requireMembership();
  const isMember = Boolean(memberSession?.user?.id);
  // Logged-in non-members still get purchase flags on public SKUs.
  const session = memberSession ?? (await getSession());
  const userId = session?.user?.id ?? null;

  const [services, userData, purchases, tier, ownsEnterprisePurchase, entitlements] = await Promise.all([
    db.product.findMany({
      // Two arms so the pre-2026-07-10 member catalog is preserved EXACTLY
      // (membershipRequired: true, whatever its `type`), and the public arm
      // admits only real service SKUs — never store courses/bundles that also
      // happen to be membershipRequired: false.
      where: {
        isActive: true,
        OR: [
          ...(isMember ? [{ membershipRequired: true }] : []),
          { membershipRequired: false, type: "service" },
        ],
      },
      orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
    }),
    userId
      ? db.user.findUnique({ where: { id: userId }, select: { selectedPath: true } })
      : Promise.resolve(null),
    userId
      ? db.purchase.findMany({
          where: { userId, status: "completed" },
          select: { productId: true },
        })
      : Promise.resolve([]),
    // Real tier incl. lifetime fallback (admins with no purchase resolve to null).
    userId && isMember ? resolveBillingTier(userId) : Promise.resolve(null),
    // Enterprise packages are one-time (no Product row, no SubscriptionTier
    // row) — the webhook marks them via grantedAccessJson (see
    // src/lib/membership-ladder.ts / MembershipRail for how this feeds the
    // recommendation rail, which must never suggest Enterprise to an owner).
    userId
      ? db.purchase.findFirst({
          where: { userId, status: "completed", grantedAccessJson: { contains: '"enterprise_hours"' } },
          select: { id: true },
        })
      : Promise.resolve(null),
    // Canonical entitlement snapshot (never a raw subscription check — admins
    // and lifetime buyers have no Subscription row). Lets the client tell an
    // admin/lifetime-elite viewer (tierSlug null, high effectiveLevel) apart
    // from a genuine non-member, so MembershipRail never recommends downward.
    entitlementsFor(session),
  ]);

  const purchased = new Set(purchases.map((p) => p.productId));

  return NextResponse.json({
    gated: !isMember,
    reason: isMember ? undefined : userId ? "not_member" : "signed_out",
    tier: tier
      ? { slug: tier.tierSlug, name: tier.tierName, cadence: tier.cadence, isLifetime: tier.isLifetime }
      : null,
    // Effective access level (0-5, ACCESS_LEVEL.ELITE=3) from the canonical
    // resolver — lets MembershipRail hide itself for admins/high-tier viewers
    // whose tierSlug resolves null (see access-control.ts ACCESS_LEVEL).
    accessLevel: entitlements.effectiveLevel,
    ownsEnterprise: Boolean(ownsEnterprisePurchase),
    selectedPath: userData?.selectedPath ?? null,
    services: services.map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      description: s.description,
      price: s.price,
      pathTag: s.pathTag,
      outcomePromise: s.outcomePromise,
      deliveryChannel: s.deliveryChannel,
      ticketInstructions: s.ticketInstructions,
      membershipRequired: s.membershipRequired,
      purchased: purchased.has(s.id),
    })),
  });
}

