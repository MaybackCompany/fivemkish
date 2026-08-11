import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";

// GET /api/events/[id] — get single published event
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Server-side events-module gate (mirrors the list route). Tier "none" is
  // blocked; members + 1:1 + admin pass via events === "unlocked".
  const ent = await resolveEntitlementForSession(session);
  if (ent.modules.events !== "unlocked") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const event = await db.event.findUnique({
      where: { id, published: true },
      include: {
        _count: { select: { rsvps: true } },
        ...(session?.user?.id
          ? {
              rsvps: {
                where: { userId: session.user.id },
                select: { id: true, status: true, reminderEmail: true, reminderDiscord: true },
              },
            }
          : {}),
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const { rsvps, _count, ...rest } = event;
    return NextResponse.json({
      ...rest,
      rsvpCount: _count.rsvps,
      ...(session?.user?.id && rsvps?.length
        ? { userRsvp: rsvps[0] }
        : {}),
    });
  } catch (error) {
    console.error("Failed to fetch event:", error);
    return NextResponse.json({ error: "Failed to fetch event" }, { status: 500 });
  }
}

