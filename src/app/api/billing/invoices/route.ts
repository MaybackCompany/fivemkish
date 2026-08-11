import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";

const querySchema = z.object({
  cursor: z
    .string()
    .regex(/^in_[A-Za-z0-9]+$/)
    .optional(),
});

// GET /api/billing/invoices — list the member's Stripe invoices for the
// History tab. Returns hosted/PDF links only; nothing card-related.
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = querySchema.safeParse({
      cursor: request.nextUrl.searchParams.get("cursor") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { stripeCustomerId: true },
    });

    if (!user?.stripeCustomerId) {
      return NextResponse.json({ invoices: [], hasMore: false, nextCursor: null });
    }

    const stripe = getStripeInstance();
    const list = await stripe.invoices.list({
      customer: user.stripeCustomerId,
      limit: 24,
      ...(parsed.data.cursor ? { starting_after: parsed.data.cursor } : {}),
    });

    const invoices = list.data
      .filter((inv) => inv.status !== "draft")
      .map((inv) => ({
        id: inv.id,
        date: new Date(inv.created * 1000).toISOString(),
        description:
          inv.lines.data[0]?.description ??
          inv.description ??
          (inv.number ? `Invoice ${inv.number}` : "Invoice"),
        amountMinor: inv.total,
        currency: inv.currency.toUpperCase(),
        status: inv.status ?? "open",
        hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
        invoicePdf: inv.invoice_pdf ?? null,
      }));

    const last = list.data[list.data.length - 1];

    return NextResponse.json({
      invoices,
      hasMore: list.has_more,
      nextCursor: list.has_more && last ? last.id : null,
    });
  } catch (error) {
    console.error("GET /api/billing/invoices error:", error);
    return NextResponse.json(
      { error: "Failed to load receipts" },
      { status: 500 },
    );
  }
}

