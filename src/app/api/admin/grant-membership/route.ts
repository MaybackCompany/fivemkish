import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import {
  getStripeInstance,
  getAppUrl,
  grantSubscriptionAccess,
  revokeSubscriptionAccess,
} from "@/lib/stripe";
import { logActivity } from "@/lib/activity-log";
import { sendEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

// Admin: grant a full membership tier directly (comp, no charge) OR send a
// card-required trial link the customer completes to start a trialing
// subscription that auto-converts when the trial ends.

const BILLINGS = ["monthly", "quarterly", "yearly"] as const;
type Billing = (typeof BILLINGS)[number];

function stripePriceForBilling(
  tier: { stripePriceId: string | null; stripeQuarterlyPriceId: string | null; stripeYearlyPriceId: string | null },
  billing: Billing,
): string | null {
  switch (billing) {
    case "monthly": return tier.stripePriceId;
    case "quarterly": return tier.stripeQuarterlyPriceId;
    case "yearly": return tier.stripeYearlyPriceId;
  }
}

async function resolveUser(identifier: string) {
  let user = await db.user.findUnique({ where: { id: identifier } });
  if (!user) {
    user = await db.user.findFirst({
      where: { OR: [{ email: identifier }, { username: identifier }] },
    });
  }
  return user;
}

// GET — active comped memberships + trialing subscriptions, for the admin list.
export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rows = await db.subscription.findMany({
    where: {
      OR: [{ compedBy: { not: null }, status: { in: ["active", "trialing"] } }, { status: "trialing" }],
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, status: true, compedBy: true, currentPeriodEnd: true, createdAt: true,
      tier: { select: { name: true } },
      user: { select: { id: true, displayName: true, email: true } },
    },
  });

  return NextResponse.json({
    grants: rows.map((r) => ({
      id: r.id,
      userId: r.user.id,
      userName: r.user.displayName || r.user.email,
      tier: r.tier.name,
      kind: r.compedBy ? "comp" : "trial",
      status: r.status,
      endsAt: r.currentPeriodEnd?.toISOString() ?? null,
      since: r.createdAt.toISOString(),
    })),
  });
}

// POST — { identifier, tierId, mode: "comp" | "trial", durationDays?, billing?, sendEmail? }
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const identifier = String(body?.identifier ?? "").trim();
  const tierId = String(body?.tierId ?? "");
  const mode = body?.mode === "trial" ? "trial" : "comp";
  if (!identifier || !tierId) {
    return NextResponse.json({ error: "User and tier are required." }, { status: 400 });
  }

  const user = await resolveUser(identifier);
  if (!user) return NextResponse.json({ error: "No user found matching that identifier." }, { status: 404 });

  const tier = await db.subscriptionTier.findUnique({
    where: { id: tierId },
    select: {
      id: true, name: true, permissionLevel: true,
      stripePriceId: true, stripeQuarterlyPriceId: true, stripeYearlyPriceId: true,
    },
  });
  if (!tier) return NextResponse.json({ error: "Tier not found." }, { status: 400 });

  // ── COMP: free full-membership grant (no Stripe) ────────────────────────
  if (mode === "comp") {
    const rawDays = Number(body?.durationDays);
    const durationDays = Number.isFinite(rawDays) && rawDays > 0 ? Math.min(3650, Math.floor(rawDays)) : 0;
    const currentPeriodEnd = durationDays > 0 ? new Date(Date.now() + durationDays * 86400000) : null;

    const sub = await db.subscription.create({
      data: {
        userId: user.id,
        tierId: tier.id,
        stripeSubscriptionId: null,
        status: "active",
        interval: "monthly",
        amountMinor: 0,
        seats: 1,
        currentPeriodEnd,
        compedBy: session.user.id,
      },
      select: { id: true },
    });
    await grantSubscriptionAccess(user.id, tier.id);
    await logActivity({
      userId: user.id,
      actorUserId: session.user.id,
      type: "plan_change",
      title: `Comped ${tier.name} membership by admin${durationDays ? ` (${durationDays} days)` : " (no expiry)"}`,
      meta: { tier: tier.name, durationDays },
    });
    return NextResponse.json({ ok: true, mode: "comp", subscriptionId: sub.id, tier: tier.name }, { status: 201 });
  }

  // ── TRIAL: card-required Stripe Checkout link ───────────────────────────
  if (!user.email) {
    return NextResponse.json({ error: "User has no email for a trial checkout." }, { status: 400 });
  }
  const billing: Billing = BILLINGS.includes(body?.billing as Billing) ? (body?.billing as Billing) : "monthly";
  const priceId = stripePriceForBilling(tier, billing);
  if (!priceId) {
    return NextResponse.json({ error: `No ${billing} Stripe price configured for ${tier.name}.` }, { status: 400 });
  }
  const rawTrial = Number(body?.durationDays);
  const trialDays = Number.isFinite(rawTrial) && rawTrial > 0 ? Math.min(90, Math.floor(rawTrial)) : 7;

  const stripe = getStripeInstance();
  const appUrl = getAppUrl();
  let checkoutUrl: string | null = null;
  try {
    const checkout = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      ...(user.stripeCustomerId ? { customer: user.stripeCustomerId } : { customer_email: user.email }),
      // Card required even during the trial so access is locked in and the
      // subscription auto-converts when the trial ends.
      payment_method_collection: "always",
      subscription_data: {
        trial_period_days: trialDays,
        metadata: { userId: user.id, tierId: tier.id, seats: "1", source: "admin_trial" },
      },
      allow_promotion_codes: true,
      success_url: `${appUrl}/dashboard?trial=started`,
      cancel_url: `${appUrl}/dashboard`,
      metadata: { userId: user.id, tierId: tier.id, source: "admin_trial" },
    });
    checkoutUrl = checkout.url;
  } catch (err) {
    console.error("grant-membership trial checkout failed", err);
    return NextResponse.json({ error: "Could not create the trial checkout. Try again." }, { status: 502 });
  }
  if (!checkoutUrl) {
    return NextResponse.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
  }

  if (body?.sendEmail === true) {
    await sendEmail(
      user.email,
      `Your ${tier.name} trial on FiveM Coach by Quasar`,
      `<p>You have been invited to a ${trialDays}-day ${tier.name} trial.</p>
       <p>Add your card to start. You will not be charged until the trial ends, and you can cancel anytime before then.</p>
       <p><a href="${checkoutUrl}">Start your ${tier.name} trial</a></p>`,
    ).catch(() => {});
  }

  await logActivity({
    userId: user.id,
    actorUserId: session.user.id,
    type: "plan_change",
    title: `${trialDays}-day ${tier.name} trial link created by admin`,
    meta: { tier: tier.name, trialDays, billing, emailed: body?.sendEmail === true },
  });

  return NextResponse.json({ ok: true, mode: "trial", checkoutUrl, trialDays, tier: tier.name }, { status: 201 });
}

// DELETE — revoke a comped membership (?userId= or ?id= the subscription).
export async function DELETE(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const userId = searchParams.get("userId");
  if (!id && !userId) return NextResponse.json({ error: "id or userId is required." }, { status: 400 });

  const where = id ? { id, compedBy: { not: null } } : { userId: userId!, compedBy: { not: null }, status: "active" };
  const comps = await db.subscription.findMany({ where, select: { id: true, userId: true, tier: { select: { name: true } } } });
  if (comps.length === 0) return NextResponse.json({ error: "No comped membership found." }, { status: 404 });

  const targetUserId = comps[0].userId;
  await db.subscription.updateMany({
    where: { id: { in: comps.map((c) => c.id) } },
    data: { status: "canceled", canceledAt: new Date() },
  });
  await revokeSubscriptionAccess(targetUserId);
  await logActivity({
    userId: targetUserId,
    actorUserId: session.user.id,
    type: "access_revoke",
    title: `Comped ${comps[0].tier.name} membership revoked by admin`,
  });

  return NextResponse.json({ ok: true });
}

