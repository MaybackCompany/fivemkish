import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { grantLifetimeAccess } from "@/lib/stripe";
import { tierFromWhopPlan } from "@/lib/whop";
import { getWhopSdk } from "@/lib/whop-sdk";
import { sendEmail } from "@/lib/email";
import { syncUserRolesWithResult } from "@/lib/discord-roles";
import { logPurchaseToDiscord, type DiscordRoleSyncResult } from "@/lib/discord-purchase-webhook";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { accrueCommissionForPayment } from "@/lib/commissions";
import { isZeroDecimal } from "@/i18n/config";

// Where Enterprise dev-hours purchase alerts land. Falls back to the sending
// inbox so the owner is never left in the dark if the env var is unset.
const ENTERPRISE_NOTIFY_EMAIL =
  process.env.ENTERPRISE_NOTIFY_EMAIL ?? "hello@quasaruniversity.com";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// POST /api/whop/webhook
//
// Whop fires this (Standard Webhooks signed) when a Whop-rail purchase completes
// — PayPal, Cash App, or financing on a one-time product. We verify the
// signature via the SDK, then grant the buyer the same lifetime access a Stripe
// one-time purchase would, provisioning the account by email if needed.
//
// Whop = one-time only, so we handle `payment.succeeded`. Recurring is Stripe.
// ---------------------------------------------------------------------------

interface WhopPaymentData {
  id: string;
  plan: { id: string } | null;
  user: { email: string | null } | null;
  // Whop reports amounts in MAJOR units (e.g. 54.99) in the payment currency.
  settlement_amount?: number | null;
  settlement_currency?: string | null;
}

export async function POST(req: NextRequest): Promise<Response> {
  const body = await req.text();
  const headers = Object.fromEntries(req.headers);

  let whopSdk: ReturnType<typeof getWhopSdk>;
  try {
    whopSdk = getWhopSdk();
  } catch {
    return new Response("webhook is not configured", { status: 503 });
  }

  let event: ReturnType<(typeof whopSdk)["webhooks"]["unwrap"]>;
  try {
    event = whopSdk.webhooks.unwrap(body, { headers });
  } catch (err) {
    console.error("[whop-webhook] signature verification failed:", err);
    return new Response("invalid signature", { status: 400 });
  }

  try {
    if (event.type === "payment.succeeded") {
      await fulfill(event.data as WhopPaymentData);
    }
    // Other event types are acknowledged (200) without action for now.
    return new Response("ok", { status: 200 });
  } catch (err) {
    // 500 → Whop retries with backoff (the event is idempotent on our side).
    console.error("[whop-webhook] fulfillment error:", err);
    return new Response("fulfillment error", { status: 500 });
  }
}

async function fulfill(payment: WhopPaymentData): Promise<void> {
  const planId = payment.plan?.id;
  const email = payment.user?.email?.trim().toLowerCase();

  if (!planId || !email) {
    console.warn("[whop-webhook] missing plan id or email", {
      paymentId: payment.id,
      planId,
      hasEmail: Boolean(email),
    });
    return;
  }

  // Enterprise dev-hours are a one-time service purchase, NOT a membership —
  // no tier to grant. Alert the owner so he can reach out and scope the work,
  // and send the buyer a "we'll be in touch" receipt.
  const hourPack = HOUR_PACKAGES.find((p) => p.whopPlanId === planId);
  if (hourPack) {
    await fulfillEnterpriseHours(hourPack.hours, email, payment.id);
    return;
  }

  const tierSlug = tierFromWhopPlan(planId);
  if (!tierSlug) {
    console.warn("[whop-webhook] unmapped Whop plan:", planId);
    return;
  }

  const tier = await db.subscriptionTier.findUnique({
    where: { slug: tierSlug },
    select: { id: true, name: true, permissionLevel: true },
  });
  if (!tier) {
    console.error("[whop-webhook] subscription tier not found:", tierSlug);
    return;
  }

  // Find or provision the buyer's account by email. Whop buyers may never have
  // signed in here — same email lets them log in (OAuth/email) and keep access.
  let user = await db.user.findUnique({
    where: { email },
    select: { id: true, isLifetime: true, discordId: true },
  });
  const isNewAccount = !user;
  if (!user) {
    const created = await db.user.create({
      data: { email, displayName: email.split("@")[0] || "Member" },
      select: { id: true, isLifetime: true, discordId: true },
    });
    user = created;
  }

  const alreadyLifetime = user.isLifetime;

  // Grant lifetime access (idempotent — safe on Whop retries).
  await grantLifetimeAccess(user.id, tier.id);

  // Audit trail: mirror the Stripe lifetime path with a Purchase row so Whop
  // sales appear in billing history, admin overviews, and refund lookups —
  // never grant lifetime access without a record. The schema has no Whop id
  // column, so the Whop payment id is namespaced into stripeSessionId (a
  // "whop_" prefix can never collide with a real Stripe "cs_" session id) to
  // give idempotency on retries. settlement_* may be absent → amount 0.
  const whopRef = `whop_${payment.id}`;
  const existingPurchase = await db.purchase.findFirst({
    where: { stripeSessionId: whopRef },
    select: { id: true },
  });
  if (!existingPurchase) {
    const purchaseCurrency = payment.settlement_currency?.toUpperCase() ?? "USD";
    const amountMajor =
      typeof payment.settlement_amount === "number" ? payment.settlement_amount : 0;
    const amountMinor =
      amountMajor > 0
        ? isZeroDecimal(purchaseCurrency)
          ? Math.round(amountMajor)
          : Math.round(amountMajor * 100)
        : 0;
    await db.purchase.create({
      data: {
        userId: user.id,
        tierId: tier.id,
        stripeSessionId: whopRef,
        amount: amountMinor,
        currency: purchaseCurrency,
        amountCharged: amountMinor,
        status: "completed",
        grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId: tier.id }]),
        email,
      },
    });
  }

  // R4: use the SAME reconciling-cache sync the Stripe lifetime path uses, not a
  // bare assignTierRoles — so discordRolesJson + discordRolesClaimed are written
  // and the app stops nagging "unclaimed" until the next login. grantLifetimeAccess
  // above already set the floor, so activeTierFor resolves the right tier here.
  let whopRoleSync: DiscordRoleSyncResult;
  if (user.discordId) {
    const r = await syncUserRolesWithResult(user.id);
    whopRoleSync = { ok: r.ok, roleIds: r.roleIds, error: r.error };
  } else {
    whopRoleSync = { ok: false, roleIds: [], error: "no discordId on user" };
  }

  // Compute amount in minor units for the purchase log.
  const whopAmountMajor = typeof payment.settlement_amount === "number" ? payment.settlement_amount : null;
  const whopCurrency = payment.settlement_currency?.toUpperCase() ?? "USD";
  const whopAmountMinor = whopAmountMajor != null
    ? (isZeroDecimal(whopCurrency) ? Math.round(whopAmountMajor) : Math.round(whopAmountMajor * 100))
    : null;

  void logPurchaseToDiscord({
    userId: user.id,
    name: null,
    email,
    discordId: user.discordId ?? null,
    itemLabel: `${tier.name} Lifetime`,
    tierSlug,
    amountMinor: whopAmountMinor,
    currency: whopCurrency,
    billing: "lifetime",
    provider: "whop",
    roleSync: whopRoleSync,
  });

  // Affiliate accrual: a Whop one-time membership purchase by a referred
  // member is a commissionable payment (20% recurring model). Idempotent on
  // the Whop payment id. No-ops when the buyer has no referral attribution
  // (e.g. accounts provisioned by this webhook were never referred).
  // TODO(commissions): handle Whop refund.created clawback once Whop refunds
  // are actually in use; today refunds are processed manually.
  await accrueWhopCommission(user.id, payment);

  // Confirmation email — only on the first grant so webhook retries don't spam.
  if (!alreadyLifetime) {
    try {
      await sendEmail(
        email,
        `Your ${tier.name} access is live`,
        confirmationHtml(tier.name, isNewAccount),
      );
    } catch (err) {
      console.error("[whop-webhook] confirmation email failed:", err);
    }
  }

  console.log(
    `[whop-webhook] granted ${tierSlug} to ${email} (payment ${payment.id}, newAccount=${isNewAccount})`,
  );
}

/**
 * Convert Whop's major-unit settlement amount to minor units and accrue.
 * Skips (never guesses) when the payload omits amount or currency.
 */
async function accrueWhopCommission(
  userId: string,
  payment: WhopPaymentData,
): Promise<void> {
  const amountMajor = payment.settlement_amount;
  const currency = payment.settlement_currency?.toUpperCase();
  if (typeof amountMajor !== "number" || amountMajor <= 0 || !currency) return;

  const grossMinor = isZeroDecimal(currency)
    ? Math.round(amountMajor)
    : Math.round(amountMajor * 100);

  await accrueCommissionForPayment({
    userId,
    grossMinor,
    currency,
    chargeId: payment.id,
  });
}

async function fulfillEnterpriseHours(
  hours: number,
  email: string,
  paymentId: string,
): Promise<void> {
  // R12: enterprise dev-hours grants the buyer the highest access (enterprise
  // level) + their Discord roles (Enterprise + Elite via tierRoleIdsFor) — same
  // as the Stripe hours path. Provision the account by email if the buyer never
  // signed in here; floor-only so it never lowers an existing level.
  const existingUser = await db.user.findUnique({
    where: { email },
    select: { id: true, permissionLevel: true, discordId: true },
  });
  const buyer =
    existingUser ??
    (await db.user.create({
      data: { email, displayName: email.split("@")[0] || "Member" },
      select: { id: true, permissionLevel: true, discordId: true },
    }));
  const ENTERPRISE_HOURS_LEVEL = 5;
  if ((buyer.permissionLevel ?? 0) < ENTERPRISE_HOURS_LEVEL) {
    await db.user.update({
      where: { id: buyer.id },
      data: { permissionLevel: ENTERPRISE_HOURS_LEVEL },
    });
  }
  let hoursRoleSync: DiscordRoleSyncResult = {
    ok: false,
    roleIds: [],
    error: "no discordId on user",
  };
  if (buyer.discordId) {
    const r = await syncUserRolesWithResult(buyer.id);
    hoursRoleSync = { ok: r.ok, roleIds: r.roleIds, error: r.error };
  }

  // Owner alert — the actionable one. He scopes + schedules the build.
  try {
    await sendEmail(
      ENTERPRISE_NOTIFY_EMAIL,
      `New Enterprise purchase — ${hours} dev hours`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:18px;margin:0 0 10px">${hours} dev hours purchased</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 6px">
          Buyer: <strong>${email}</strong>
        </p>
        <p style="font-size:13px;color:#9aa1ab;margin:0">Whop payment ${paymentId}. Reach out to scope the build.</p>
      </div>`,
    );
  } catch (err) {
    console.error("[whop-webhook] owner hours alert failed:", err);
  }

  // Buyer receipt — sets the expectation that this is hands-on, not instant access.
  try {
    await sendEmail(
      email,
      `Your ${hours} dev hours are booked`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:20px;margin:0 0 12px">Thanks — your ${hours} dev hours are booked</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
          Our team builds your server with these hours. We'll email you within one
          business day to scope the work and schedule the kickoff. Reply here any time.
        </p>
        <p style="font-size:12px;color:#9aa1ab;margin:18px 0 0">
          FiveM Coach by Quasar
        </p>
      </div>`,
    );
  } catch (err) {
    console.error("[whop-webhook] buyer hours receipt failed:", err);
  }

  void logPurchaseToDiscord({
    userId: buyer.id,
    name: null,
    email,
    discordId: buyer.discordId,
    itemLabel: `${hours} Enterprise Dev Hours`,
    tierSlug: "enterprise",
    amountMinor: null, // settlement amount not plumbed into this helper
    currency: null,
    billing: "one-time",
    provider: "whop",
    roleSync: hoursRoleSync,
  });

  console.log(
    `[whop-webhook] enterprise hours: ${hours}h bought by ${email} (payment ${paymentId})`,
  );
}

function confirmationHtml(tierName: string, isNewAccount: boolean): string {
  const signInLine = isNewAccount
    ? "Sign in with this email (Google, Discord, or GitHub) to open your account."
    : "Sign in to your account to access everything.";
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
      <h2 style="font-size:20px;margin:0 0 12px">You're in — ${tierName} access is active</h2>
      <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
        Your payment went through and your ${tierName} access is now live. ${signInLine}
      </p>
      <a href="${(process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "")}/login"
         style="display:inline-block;background:#0091ff;color:#fff;text-decoration:none;
                font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px">
        Open my account
      </a>
      <p style="font-size:12px;color:#9aa1ab;margin:18px 0 0">
        FiveM Coach by Quasar · Questions? Reply to this email.
      </p>
    </div>`;
}

