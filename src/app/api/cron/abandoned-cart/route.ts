import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { publicOfferNameForLegacyTier } from "@/lib/offer-pages";

export const dynamic = "force-dynamic";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

const BRAND = "#d97706";
const INK = "#1c1917";
const INK_SOFT = "#44403c";
const MUTED = "#a8a29e";

const ONE_HOUR = 60 * 60 * 1000;
const RECOVERY_DELAY = 10 * ONE_HOUR;
const CLAIM_TIMEOUT = 30 * 60 * 1000;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function tierDisplay(slug: string): string {
  return publicOfferNameForLegacyTier(slug) ?? "plan";
}

function wrap(content: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr><td style="font-size:18px;font-weight:700;color:${INK};">FiveMCoach</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e7e5e4;overflow:hidden;">
        <tr><td style="padding:32px 24px;">${content}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function cta(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr><td style="background:${BRAND};border-radius:8px;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">${text}</a>
  </td></tr>
</table>`;
}

function withUnsubscribe(html: string, token: string): string {
  const url = `${SITE_URL}/api/abandoned-cart/unsubscribe?token=${encodeURIComponent(token)}`;
  return html.replace(
    "</body>",
    `<p style="text-align:center;font-size:12px;color:${MUTED};"><a href="${url}" style="color:${MUTED};">Unsubscribe from checkout reminders</a></p></body>`,
  );
}

interface EmailTemplate {
  subject: string;
  html: (ctaUrl: string, tierSlug: string) => string;
}

// ─── Email 1 — 1h, helpful reminder, no discount ────────────

const email1: EmailTemplate = {
  subject: "You were one step away",
  html: (ctaUrl, tierSlug) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      Your ${escapeHtml(tierDisplay(tierSlug))} checkout is still open
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      We noticed you didn't finish checkout. The link below picks up exactly
      where you left off.
    </p>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      If something broke or blocked you, reply and tell us what happened.
    </p>
    ${cta("Resume my checkout", ctaUrl)}
    <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
      Review the plan scope, support boundaries, and cancellation terms before completing checkout.
    </p>
  `),
};

// ─── Email 2 — 24h, the honest objection-handler ────────────
// 2026-08-09: the previous version promised a 10% code (BUILD10) that did not
// exist in Stripe, quoted a member the Testimonial table has no record of, and
// counted down a 48-hour expiry nothing enforced. All three retired; the gate
// in abandoned-cart-copy.test.ts keeps them out.

const email2: EmailTemplate = {
  subject: "Still deciding? Ask us anything",
  html: (ctaUrl, tierSlug) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      Still deciding on ${escapeHtml(tierDisplay(tierSlug))}?
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      Review the included resources, support boundaries, billing cadence, and
      cancellation terms before deciding.
    </p>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      And if a different plan would fit you better, reply and we will say so
      honestly. That answer costs nothing.
    </p>
    ${cta("Resume my checkout", ctaUrl)}
  `),
};

// ─── Email 3 — 72h, last chance + guarantee ─────────────────

const email3: EmailTemplate = {
  subject: "Last call on your checkout",
  html: (ctaUrl, tierSlug) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      Final nudge on your ${escapeHtml(tierDisplay(tierSlug))} checkout
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      This is the last time we reach out about this checkout.
    </p>
    <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Before you decide:</p>
    <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
      <li>Confirm the plan scope and support boundaries</li>
      <li>Confirm the billing cadence and cancellation terms</li>
    </ul>
    ${cta("Resume my checkout", ctaUrl)}
    <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
      If this isn't the right time, no hard feelings. Reply if a different plan would fit better, we'll help you think through it.
    </p>
  `),
};

const EMAIL_TEMPLATES: Record<number, EmailTemplate> = {
  0: email1,
  1: email2,
  2: email3,
};

// ─── Store-cart templates (power-ups / guides) ──────────────
// No tier/discount code — these are one-time products. The resume link rebuilds
// the exact cart, so the buyer lands one click from paying.

interface StoreEmailTemplate {
  subject: string;
  html: (ctaUrl: string, itemCount: number) => string;
}

function itemsLabel(n: number): string {
  return n === 1 ? "item" : "items";
}

const storeEmail1: StoreEmailTemplate = {
  subject: "Your cart is saved",
  html: (ctaUrl, itemCount) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      Your ${itemCount} ${itemsLabel(itemCount)} are still in your cart
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      You didn't finish checking out. We saved your cart, so picking up where you
      left off is one click away.
    </p>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      Hit a snag? Reply to this email and a real person will help, usually same-day.
    </p>
    ${cta("Resume my cart", ctaUrl)}
  `),
};

const storeEmail2: StoreEmailTemplate = {
  subject: "Still want these? Your cart is waiting",
  html: (ctaUrl, itemCount) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      Your cart is still saved
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      The ${itemCount} ${itemsLabel(itemCount)} you picked are still saved. Review
      each product's delivery details before completing checkout.
    </p>
    ${cta("Review my cart", ctaUrl)}
    <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
      Review the included support and delivery boundary on the selected product before purchase.
    </p>
  `),
};

const storeEmail3: StoreEmailTemplate = {
  subject: "Last reminder about your cart",
  html: (ctaUrl, itemCount) => wrap(`
    <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
      One last nudge on your ${itemCount} ${itemsLabel(itemCount)}
    </h2>
    <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
      This is the last time we'll email about this cart. It's still saved if you
      want it.
    </p>
    ${cta("Check out now", ctaUrl)}
    <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
      Not the right time? No hard feelings. Reply if you have a question about any of the items.
    </p>
  `),
};

const STORE_TEMPLATES: Record<number, StoreEmailTemplate> = {
  0: storeEmail1,
  1: storeEmail2,
  2: storeEmail3,
};

/** Rebuild the `?cart=id:qty,...` param from a stored store cart, or "" if unreadable. */
function cartParamFromJson(cartJson: string | null): { param: string; count: number; productIds: string[] } {
  if (!cartJson) return { param: "", count: 0, productIds: [] };
  try {
    const lines = JSON.parse(cartJson) as { productId?: string; qty?: number }[];
    const valid = Array.isArray(lines)
      ? lines.filter((l) => l && typeof l.productId === "string")
      : [];
    if (!valid.length) return { param: "", count: 0, productIds: [] };
    const param = valid
      .map((l) => `${l.productId}:${Math.max(1, Math.floor(Number(l.qty) || 1))}`)
      .join(",");
    return { param: encodeURIComponent(param), count: valid.length, productIds: [...new Set(valid.map((line) => line.productId!))] };
  } catch {
    return { param: "", count: 0, productIds: [] };
  }
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const carts = await db.abandonedCart.findMany({
      where: {
        recoveredAt: null,
        emailsSent: 0,
        marketingConsent: true,
        createdAt: { lte: new Date(Date.now() - RECOVERY_DELAY) },
        OR: [
          { recoveryClaimedAt: null },
          { recoveryClaimedAt: { lt: new Date(Date.now() - CLAIM_TIMEOUT) } },
        ],
      },
    });

    const now = Date.now();
    let sentCount = 0;

    for (const cart of carts) {
      const ageMs = now - cart.createdAt.getTime();
      if (!cart.marketingConsent || cart.recoveredAt || cart.emailsSent !== 0 || ageMs < RECOVERY_DELAY) continue;

      const [userSuppression, leadSuppression, newerCart] = await Promise.all([
        db.user.findFirst({ where: { email: cart.email, emailOptOut: true }, select: { id: true } }),
        db.lead.findFirst({ where: { email: cart.email, unsubscribedAt: { not: null } }, select: { id: true } }),
        db.abandonedCart.findFirst({
          where: {
            id: { not: cart.id },
            email: cart.email,
            kind: cart.kind,
            recoveredAt: null,
            createdAt: { gt: cart.createdAt },
          },
          select: { id: true },
        }),
      ]);
      if (userSuppression || leadSuppression || newerCart) continue;

      let subject: string;
      let html: string;

      if (cart.kind === "store") {
        const template = getStoreTemplate(cart.emailsSent, ageMs);
        if (!template) continue;
        const { param, count, productIds } = cartParamFromJson(cart.cartJson);
        // No readable cart -> nothing to resume; skip without burning a send slot.
        if (!param) continue;
        const available = await db.product.count({ where: { id: { in: productIds }, isActive: true } });
        if (available !== productIds.length) continue;
        const ctaUrl = `${SITE_URL}/checkout?cart=${param}&email=${encodeURIComponent(cart.email)}&source=store`;
        subject = template.subject;
        html = template.html(ctaUrl, count);
      } else {
        const template = getTemplateForCart(cart.emailsSent, ageMs);
        if (!template) continue;
        const ctaUrl = `${SITE_URL}/checkout?tier=${encodeURIComponent(cart.tierSlug)}&billing=${encodeURIComponent(cart.billing)}`;
        subject = template.subject;
        html = template.html(ctaUrl, cart.tierSlug);
      }

      html = withUnsubscribe(html, cart.unsubscribeToken);

      const claimed = await db.abandonedCart.updateMany({
        where: {
          id: cart.id,
          recoveredAt: null,
          emailsSent: 0,
          marketingConsent: true,
          OR: [
            { recoveryClaimedAt: null },
            { recoveryClaimedAt: { lt: new Date(now - CLAIM_TIMEOUT) } },
          ],
        },
        data: { recoveryClaimedAt: new Date(now) },
      });
      if (claimed.count !== 1) continue;

      const result = await sendEmail(cart.email, subject, html);

      if (result.success) {
        await db.abandonedCart.update({
          where: { id: cart.id },
          data: { emailsSent: 1, recoveryClaimedAt: null },
        });
        sentCount++;
      } else {
        await db.abandonedCart.update({
          where: { id: cart.id },
          data: { recoveryClaimedAt: null },
        });
        console.error(
          `[abandoned-cart-cron] Failed for cart ${cart.id}: ${result.error}`,
        );
      }
    }

    return NextResponse.json({ success: true, emailsSent: sentCount });
  } catch (error) {
    console.error("[abandoned-cart-cron] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

function getTemplateForCart(
  emailsSent: number,
  ageMs: number,
): EmailTemplate | null {
  if (emailsSent === 0 && ageMs >= RECOVERY_DELAY) return EMAIL_TEMPLATES[0];
  return null;
}

function getStoreTemplate(
  emailsSent: number,
  ageMs: number,
): StoreEmailTemplate | null {
  if (emailsSent === 0 && ageMs >= RECOVERY_DELAY) return STORE_TEMPLATES[0];
  return null;
}
