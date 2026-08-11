import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";

// GET /api/events — list upcoming published events
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Server-side events-module gate. The /calendar UI blur is convenience only;
  // tier "none" (logged-in non-member) is blocked here. Members + 1:1 + admin
  // resolve to events === "unlocked" and pass.
  const ent = await resolveEntitlementForSession(session);
  if (ent.modules.events !== "unlocked") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);

  const upcoming = searchParams.get("upcoming");
  const month = searchParams.get("month");
  const year = searchParams.get("year");

  const where: Record<string, unknown> = { published: true };

  if (upcoming === "true") {
    // Next 5 upcoming events from now
    where.startTime = { gte: new Date() };
  } else if (month && year) {
    // Calendar month view
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    const startOfMonth = new Date(Date.UTC(y, m - 1, 1));
    const endOfMonth = new Date(Date.UTC(y, m, 1));
    where.startTime = { gte: startOfMonth, lt: endOfMonth };
  }

  try {
    const events = await db.event.findMany({
      where,
      orderBy: { startTime: "asc" },
      ...(upcoming === "true" ? { take: 5 } : {}),
      include: {
        // Event host (creator) for the event-card host row. Real member only.
        createdBy: {
          select: { id: true, avatar: true, image: true, displayName: true, name: true },
        },
        // Going-only: the count backs "X going" social proof, counting
        // "interested" or "declined" rows would inflate it dishonestly.
        _count: { select: { rsvps: { where: { status: "going" } } } },
        // First 4 going RSVPs back the avatar stack. Real members only;
        // the UI renders nothing when this comes back empty.
        rsvps: {
          where: { status: "going" },
          orderBy: { createdAt: "asc" },
          take: 4,
          select: {
            user: {
              select: {
                id: true,
                avatar: true,
                image: true,
                displayName: true,
                name: true,
              },
            },
          },
        },
      },
    });

    // The include above is going-only, so the viewer's own RSVP (any status,
    // any position) needs its own lookup.
    const userRsvpByEvent = new Map<
      string,
      { status: string; reminderEmail: boolean; reminderDiscord: boolean }
    >();
    if (session?.user?.id && events.length > 0) {
      const ownRsvps = await db.eventRsvp.findMany({
        where: {
          userId: session.user.id,
          eventId: { in: events.map((e) => e.id) },
        },
        select: {
          eventId: true,
          status: true,
          reminderEmail: true,
          reminderDiscord: true,
        },
      });
      for (const rsvp of ownRsvps) {
        userRsvpByEvent.set(rsvp.eventId, {
          status: rsvp.status,
          reminderEmail: rsvp.reminderEmail,
          reminderDiscord: rsvp.reminderDiscord,
        });
      }
    }

    const result = events.map((event) => {
      const { rsvps, _count, createdBy, ...rest } = event;
      const userRsvp = userRsvpByEvent.get(event.id);
      const hostName = createdBy?.displayName || createdBy?.name || null;
      return {
        ...rest,
        rsvpCount: _count.rsvps,
        goingAvatars: rsvps.map((rsvp) => ({
          id: rsvp.user.id,
          avatar: rsvp.user.avatar ?? rsvp.user.image ?? null,
          name: rsvp.user.displayName || rsvp.user.name || null,
        })),
        // Host row data; null name -> the UI omits the row rather than faking.
        host: hostName
          ? { id: createdBy!.id, name: hostName, avatar: createdBy!.avatar ?? createdBy!.image ?? null }
          : null,
        ...(userRsvp ? { userRsvp } : {}),
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch events:", error);
    return NextResponse.json({ error: "Failed to fetch events" }, { status: 500 });
  }
}

