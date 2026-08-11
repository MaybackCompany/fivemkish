import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { EmailSender } from "@/lib/email/sender";
import { getSession } from "@/lib/permissions";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { getStripeInstance } from "@/lib/stripe";

type RouteContext = { params: Promise<{ id: string }> };

const paramsSchema = z.object({
  id: z.string().min(1).regex(/^in_[A-Za-z0-9]+$/),
});

// POST /api/billing/invoices/[id]/resend — email the member the invoice's
// hosted_invoice_url / invoice_pdf link via our own mailer. We never call
// stripe.invoices.sendInvoice (invalid on charge_automatically invoices).
export async function POST(_req: NextRequest, { params }: RouteContext) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = paramsSchema.safeParse(await params);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid receipt" }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { stripeCustomerId: true, email: true },
    });

    if (!user?.stripeCustomerId || !user.email) {
      return NextResponse.json(
        { error: "No billing account found" },
        { status: 404 },
      );
    }

    const stripe = getStripeInstance();
    const invoice = await stripe.invoices.retrieve(parsed.data.id);
    const owner =
      typeof invoice.customer === "string"
        ? invoice.customer
        : invoice.customer?.id;

    if (owner !== user.stripeCustomerId) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const receiptUrl = invoice.hosted_invoice_url ?? invoice.invoice_pdf;
    if (!receiptUrl) {
      return NextResponse.json(
        { error: "This receipt has no downloadable copy yet" },
        { status: 409 },
      );
    }

    const result = await EmailSender.send(
      "email.sendReceiptEmail",
      { userId: session.user.id, email: user.email },
      {
        description:
          invoice.lines.data[0]?.description ??
          invoice.description ??
          (invoice.number ? `Invoice ${invoice.number}` : "Invoice"),
        amountLabel: formatMinorUnits(invoice.total, invoice.currency),
        dateLabel: new Date(invoice.created * 1000).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        receiptUrl,
      },
    );

    if (!result.success) {
      return NextResponse.json(
        { error: "Could not send the receipt email. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/billing/invoices/[id]/resend error:", error);
    return NextResponse.json(
      { error: "Failed to resend receipt" },
      { status: 500 },
    );
  }
}

