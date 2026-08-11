import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/services/tickets/:id — fetch a ticket (owner only).
// PATCH /api/services/tickets/:id — owner updates clientMessage only.

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const ticket = await db.serviceTicket.findUnique({
    where: { id },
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
      purchase: {
        select: { amount: true, createdAt: true },
      },
    },
  });

  if (!ticket || ticket.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ticket });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = (await request.json()) as { clientMessage?: string; heardAbout?: string };
    const clientMessage = (body.clientMessage ?? "").trim();
    // T1.11 attribution backstop. Capped rather than rejected: a buyer pasting
    // a long story about how they found us is a good problem, and refusing
    // their brief over it would not be.
    const heardAbout = (body.heardAbout ?? "").trim().slice(0, 500);

    const ticket = await db.serviceTicket.findUnique({ where: { id } });
    if (!ticket || ticket.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (ticket.status === "completed" || ticket.status === "cancelled") {
      return NextResponse.json(
        { error: "Ticket is closed and cannot be edited" },
        { status: 409 },
      );
    }

    // T1.9: the ticket is auto-created empty at purchase, so openedAt marks
    // when money moved, not when the client asked us anything. Stamp the first
    // non-empty brief: that is the only fair start for a response clock,
    // because before it there is nothing to respond to. First submission only,
    // so later edits do not restart the clock and flatter the numbers.
    const startsClock = !ticket.clientMessageAt && clientMessage.length > 0;

    const updated = await db.serviceTicket.update({
      where: { id },
      data: {
        clientMessage,
        ...(startsClock ? { clientMessageAt: new Date() } : {}),
        // Only overwrite with a real answer: a later save with the field left
        // blank must not erase what they already told us.
        ...(heardAbout ? { heardAbout } : {}),
      },
    });

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("PATCH /api/services/tickets/:id error:", error);
    return NextResponse.json(
      { error: "Failed to update ticket" },
      { status: 500 },
    );
  }
}

