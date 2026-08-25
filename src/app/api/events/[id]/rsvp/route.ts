import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";

// POST /api/events/[id]/rsvp — create or update RSVP
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Server-side events-module gate. Logged-in non-members (tier "none") cannot
  // RSVP; members + 1:1 + admin resolve to events === "unlocked" and pass.
  const ent = await resolveEntitlementForSession(session);
  if (ent.modules.events !== "unlocked") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const { status, reminderEmail, reminderDiscord } = body;

  const validStatuses = ["going", "interested", "declined"];
  if (!status || !validStatuses.includes(status)) {
    return NextResponse.json(
      { error: "Invalid status. Must be: going, interested, or declined" },
      { status: 400 }
    );
  }

  try {
    // Verify event exists and is published
    const event = await db.event.findUnique({
      where: { id, published: true },
      select: { id: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const rsvp = await db.eventRsvp.upsert({
      where: {
        eventId_userId: {
          eventId: id,
          userId: session.user.id,
        },
      },
      update: {
        status,
        ...(reminderEmail !== undefined ? { reminderEmail } : {}),
        ...(reminderDiscord !== undefined ? { reminderDiscord } : {}),
      },
      create: {
        eventId: id,
        userId: session.user.id,
        status,
        reminderEmail: reminderEmail ?? true,
        reminderDiscord: reminderDiscord ?? false,
      },
    });

    return NextResponse.json(rsvp);
  } catch (error) {
    console.error("Failed to upsert RSVP:", error);
    return NextResponse.json({ error: "Failed to update RSVP" }, { status: 500 });
  }
}

// DELETE /api/events/[id]/rsvp — remove RSVP
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ent = await resolveEntitlementForSession(session);
  if (ent.modules.events !== "unlocked") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { id } = await params;

  try {
    await db.eventRsvp.delete({
      where: {
        eventId_userId: {
          eventId: id,
          userId: session.user.id,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "RSVP not found" }, { status: 404 });
  }
}
