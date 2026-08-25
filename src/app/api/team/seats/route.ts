import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { seatSummary } from "@/lib/team";
import { addSeats, seatBilling, MAX_SEATS } from "@/lib/seats";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

export const dynamic = "force-dynamic";

// GET /api/team/seats — seat pricing for the viewer's plan (drives the upsell modal).
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [billing, summary] = await Promise.all([
    seatBilling(session.user.id),
    seatSummary(session.user.id),
  ]);
  return NextResponse.json({
    summary,
    maxSeats: MAX_SEATS,
    billing: billing
      ? {
          tierName: publicOfferLabelForLegacyPlanLabel(billing.tierName),
          interval: billing.interval,
          currency: billing.currency,
          seatPriceMinor: billing.seatPriceMinor,
          // Purchasable only when the plan has a Stripe sub AND a configured
          // seat price. Tiers without seat pricing (e.g. Enterprise) are not
          // self-serve — the modal routes them to contact-sales instead.
          purchasable: Boolean(billing.stripeSubscriptionId && billing.stripeSeatPriceId),
        }
      : null,
  });
}

// POST /api/team/seats — buy extra seats onto the active subscription.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const raw = Number(body?.add);
  if (!Number.isFinite(raw) || raw < 1 || raw > MAX_SEATS) {
    return NextResponse.json({ error: "Invalid seat count." }, { status: 400 });
  }
  const add = Math.floor(raw);

  const result = await addSeats(session.user.id, add);
  if (!result.ok) {
    const status = result.code === "stripe_error" ? 502 : 409;
    return NextResponse.json({ error: result.error, code: result.code }, { status });
  }

  return NextResponse.json({ ok: true, seats: result.seats, summary: await seatSummary(session.user.id) });
}
