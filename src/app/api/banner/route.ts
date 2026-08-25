import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStripeInstance } from "@/lib/stripe";
import type { SiteBanner } from "@/generated/prisma/client";

// Public banner state. Returns the banner only while enabled AND unexpired,
// so the client can never show a dead deadline. Cached briefly at the edge.
// Also resolves the banner code's Stripe percent_off so the marketing pages
// can show the discounted price (the same code is re-applied at checkout).

// Percentage off for the banner's promo code, resolved live from Stripe.
// Returns null for unknown/amount-off/expired codes — never throws (the banner
// must always render). Only percentage coupons drive on-page price discounts.
async function resolvePercentOff(code: string): Promise<number | null> {
  if (!code) return null;
  try {
    const stripe = getStripeInstance();
    const { data } = await stripe.promotionCodes.list({
      code,
      active: true,
      limit: 1,
      expand: ["data.promotion.coupon"],
    });
    const pc = data[0];
    const coupon = pc && typeof pc.promotion.coupon === "object" ? pc.promotion.coupon : null;
    return coupon?.percent_off ?? null;
  } catch {
    return null;
  }
}

export async function GET() {
  // `db` is a lazy Proxy. Accessing the model delegate itself can throw before
  // a Promise exists, so a chained `.catch()` does not protect public pages
  // when local or production database configuration is unavailable.
  let banner: SiteBanner | null = null;
  try {
    banner = await db.siteBanner.findFirst();
  } catch {
    banner = null;
  }
  const liveBanner =
    banner &&
    banner.enabled &&
    banner.message &&
    (!banner.expiresAt || banner.expiresAt > new Date())
      ? banner
      : null;

  const percentOff = liveBanner?.code ? await resolvePercentOff(liveBanner.code) : null;

  return NextResponse.json(
    {
      banner: liveBanner
        ? {
            message: liveBanner.message,
            code: liveBanner.code || null,
            href: liveBanner.href,
            expiresAt: liveBanner.expiresAt ? liveBanner.expiresAt.toISOString() : null,
            percentOff,
          }
        : null,
    },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
