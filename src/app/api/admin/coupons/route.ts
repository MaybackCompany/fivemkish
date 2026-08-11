import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";

// Admin coupon management. Coupons + promotion codes live in Stripe (the
// checkout already validates/applies them there); this surface lists,
// creates, and deactivates them so nobody has to open the Stripe dashboard.

interface CreateBody {
  code?: string;
  percentOff?: number;
  maxRedemptions?: number;
  expiresAt?: string; // ISO date
  appliesForever?: boolean; // recurring discount vs first payment only
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const stripe = getStripeInstance();
  const codes = await stripe.promotionCodes.list({
    limit: 50,
    expand: ["data.promotion.coupon"],
  });

  return NextResponse.json({
    coupons: codes.data.map((pc) => {
      const coupon =
        typeof pc.promotion.coupon === "object" ? pc.promotion.coupon : null;
      return {
        id: pc.id,
        code: pc.code,
        active: pc.active,
        percentOff: coupon?.percent_off ?? null,
        amountOff: coupon?.amount_off ?? null,
        currency: coupon?.currency ?? null,
        duration: coupon?.duration ?? null,
        timesRedeemed: pc.times_redeemed,
        maxRedemptions: pc.max_redemptions,
        expiresAt: pc.expires_at ? new Date(pc.expires_at * 1000).toISOString() : null,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as CreateBody;
  const code = (body.code ?? "").trim().toUpperCase();
  const percentOff = Number(body.percentOff);

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return NextResponse.json(
      { error: "Code must be 3-30 chars: letters, numbers, - or _" },
      { status: 400 },
    );
  }
  if (!Number.isFinite(percentOff) || percentOff < 1 || percentOff > 100) {
    return NextResponse.json({ error: "percentOff must be 1-100" }, { status: 400 });
  }
  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
  if (expiresAt && (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date())) {
    return NextResponse.json({ error: "expiresAt must be a future date" }, { status: 400 });
  }
  const maxRedemptions =
    body.maxRedemptions != null ? Math.max(1, Math.floor(Number(body.maxRedemptions))) : undefined;

  const stripe = getStripeInstance();
  const coupon = await stripe.coupons.create({
    percent_off: percentOff,
    duration: body.appliesForever ? "forever" : "once",
    name: code,
  });
  const promotionCode = await stripe.promotionCodes.create({
    promotion: { type: "coupon", coupon: coupon.id },
    code,
    ...(maxRedemptions ? { max_redemptions: maxRedemptions } : {}),
    ...(expiresAt ? { expires_at: Math.floor(expiresAt.getTime() / 1000) } : {}),
  });

  return NextResponse.json({
    ok: true,
    id: promotionCode.id,
    code: promotionCode.code,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { id?: string; active?: boolean };
  if (!body.id || typeof body.active !== "boolean") {
    return NextResponse.json({ error: "id and active are required" }, { status: 400 });
  }

  const stripe = getStripeInstance();
  const updated = await stripe.promotionCodes.update(body.id, { active: body.active });
  return NextResponse.json({ ok: true, active: updated.active });
}

