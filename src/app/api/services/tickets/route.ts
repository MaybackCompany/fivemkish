import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/services/tickets — list the caller's tickets (latest first).
// POST /api/services/tickets — create or update a ticket for a purchase.
//   body: { purchaseId: string, clientMessage: string }
//   If a ticket exists for that purchase it is updated with clientMessage;
//   otherwise a pending ticket is created. Purchase must belong to the caller.

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await db.serviceTicket.findMany({
    where: { userId: session.user.id },
    include: {
      product: {
        select: {
          slug: true,
          title: true,
          pathTag: true,
          deliveryChannel: true,
          ticketInstructions: true,
        },
      },
    },
    orderBy: { openedAt: "desc" },
  });

  return NextResponse.json({ tickets });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      purchaseId?: string;
      clientMessage?: string;
    };

    const purchaseId = body.purchaseId;
    const clientMessage = (body.clientMessage ?? "").trim();

    if (!purchaseId) {
      return NextResponse.json(
        { error: "purchaseId is required" },
        { status: 400 },
      );
    }

    const purchase = await db.purchase.findUnique({
      where: { id: purchaseId },
      include: { product: true, ticket: true },
    });

    if (!purchase || purchase.userId !== session.user.id) {
      return NextResponse.json(
        { error: "Purchase not found" },
        { status: 404 },
      );
    }

    if (!purchase.product || !purchase.productId) {
      return NextResponse.json(
        { error: "This purchase is not a product purchase" },
        { status: 400 },
      );
    }

    if (!purchase.product.membershipRequired) {
      return NextResponse.json(
        { error: "This product does not include a service ticket" },
        { status: 400 },
      );
    }

    if (purchase.ticket) {
      const updated = await db.serviceTicket.update({
        where: { id: purchase.ticket.id },
        data: { clientMessage },
      });
      return NextResponse.json({ ticket: updated, created: false });
    }

    const created = await db.serviceTicket.create({
      data: {
        userId: session.user.id,
        productId: purchase.productId,
        purchaseId: purchase.id,
        clientMessage,
        status: "pending",
      },
    });

    return NextResponse.json({ ticket: created, created: true });
  } catch (error) {
    console.error("POST /api/services/tickets error:", error);
    return NextResponse.json(
      { error: "Failed to create ticket" },
      { status: 500 },
    );
  }
}

