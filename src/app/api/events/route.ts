import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";
import { listCalendarEvents } from "@/lib/calendar-events";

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

  const month = searchParams.get("month");
  const year = searchParams.get("year");

  const isMonthView = month !== null || year !== null;

  try {
    const events = await listCalendarEvents({
      userId: session.user.id,
      ...(isMonthView ? { month: Number(month), year: Number(year) } : {}),
    });
    return NextResponse.json(events);
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to fetch events:", error);
    return NextResponse.json({ error: "Failed to fetch events" }, { status: 500 });
  }
}
