import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizePath } from "@/lib/user-path";
import { authRateLimitKey, checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";

const VALID_TIERS = ["pro", "elite"] as const;
const VALID_BILLINGS = ["monthly", "yearly"] as const;
// Accepts legacy "entrepreneur" — coerced to "developer" before persistence.
const ACCEPTED_PATH_INPUTS = [
  "server_owner",
  "developer",
  "entrepreneur",
] as const;

interface CartLine {
  productId?: string;
  qty?: number;
}

interface AbandonedCartBody {
  email?: string;
  discordUsername?: string;
  tierSlug?: string;
  billing?: string;
  path?: string;
  kind?: string;
  cart?: CartLine[];
  marketingConsent?: boolean;
}

const MAX_CART_LINES = 50;

export async function POST(request: Request) {
  try {
    const sharedRate = await checkAuthRateLimit(
      "public_cart_submit",
      enterpriseRateLimitKey(request),
    );
    if (!sharedRate.allowed) {
      return NextResponse.json(
        { success: false, error: sharedRate.unavailable ? "Submission protection is temporarily unavailable." : "Too many requests." },
        { status: sharedRate.unavailable ? 503 : 429, headers: { "Retry-After": String(sharedRate.retryAfter ?? 60) } },
      );
    }

    // Rate limit: 10 requests per IP per hour
    const ip = authRateLimitKey(request);
    const rateCheck = checkRateLimit(`abandoned-cart:${ip}`, 10, 60 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many requests." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as AbandonedCartBody;

    const { email, discordUsername, tierSlug, billing, path } = body;
    const marketingConsent = body.marketingConsent === true;

    // Validate required fields
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Valid email is required" },
        { status: 400 },
      );
    }

    if (discordUsername && typeof discordUsername === "string" && discordUsername.length > 64) {
      return NextResponse.json(
        { success: false, error: "Discord username is too long" },
        { status: 400 },
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Store cart (multi-item power-ups/guides): no tier, persist the cart so the
    // cron can email a resume link. One open store row per email.
    if (body.kind === "store") {
      const lines = Array.isArray(body.cart)
        ? body.cart
            .filter((l) => l && typeof l.productId === "string" && l.productId.length <= 64)
            .slice(0, MAX_CART_LINES)
            .map((l) => ({
              productId: l.productId as string,
              qty: Math.max(1, Math.min(99, Math.floor(Number(l.qty) || 1))),
            }))
        : [];
      if (!lines.length) {
        return NextResponse.json(
          { success: false, error: "cart must have at least one item" },
          { status: 400 },
        );
      }
      const cartJson = JSON.stringify(lines);
      const existingStore = await db.abandonedCart.findFirst({
        where: { email: normalizedEmail, kind: "store", recoveredAt: null },
      });
      if (existingStore) {
        await db.abandonedCart.update({
          where: { id: existingStore.id },
          data: { cartJson, discordUsername: discordUsername ?? existingStore.discordUsername, marketingConsent },
        });
      } else {
        await db.abandonedCart.create({
          data: {
            email: normalizedEmail,
            discordUsername: discordUsername ?? null,
            kind: "store",
            tierSlug: "store",
            billing: "store",
            cartJson,
            marketingConsent,
          },
        });
      }
      return NextResponse.json({ success: true });
    }

    if (
      !tierSlug ||
      !VALID_TIERS.includes(tierSlug as (typeof VALID_TIERS)[number])
    ) {
      return NextResponse.json(
        { success: false, error: "tierSlug must be 'pro' or 'elite'" },
        { status: 400 },
      );
    }

    if (
      !billing ||
      !VALID_BILLINGS.includes(billing as (typeof VALID_BILLINGS)[number])
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "billing must be 'monthly' or 'yearly'",
        },
        { status: 400 },
      );
    }

    if (
      path &&
      !ACCEPTED_PATH_INPUTS.includes(path as (typeof ACCEPTED_PATH_INPUTS)[number])
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "path must be 'server_owner' or 'developer'",
        },
        { status: 400 },
      );
    }

    const normalizedPath = path ? normalizePath(path) : null;

    // Upsert: find existing unrecovered cart for this email+tier, or create new
    const existing = await db.abandonedCart.findFirst({
      where: {
        email: email.toLowerCase().trim(),
        tierSlug,
        recoveredAt: null,
      },
    });

    if (existing) {
      await db.abandonedCart.update({
        where: { id: existing.id },
        data: {
          billing,
          path: normalizedPath ?? existing.path,
          discordUsername: discordUsername ?? existing.discordUsername,
          marketingConsent,
        },
      });
    } else {
      await db.abandonedCart.create({
        data: {
          email: email.toLowerCase().trim(),
          discordUsername: discordUsername ?? null,
          tierSlug,
          billing,
          path: normalizedPath,
          marketingConsent,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[abandoned-cart] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
