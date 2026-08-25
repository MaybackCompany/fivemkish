import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { validateEventRecurrence } from "@/lib/events";

// GET /api/admin/events/[id] — get single event with all details
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const event = await db.event.findUnique({
      where: { id },
      include: {
        _count: { select: { rsvps: true } },
        rsvps: {
          include: {
            user: {
              select: { id: true, displayName: true, avatar: true, username: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        exceptions: { orderBy: { originalDate: "asc" } },
        createdBy: {
          select: { id: true, displayName: true, avatar: true },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json(event);
  } catch (error) {
    console.error("Failed to fetch event:", error);
    return NextResponse.json({ error: "Failed to fetch event" }, { status: 500 });
  }
}

// PUT /api/admin/events/[id] — update event
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const existing = await db.event.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const allowedFields = [
    "title", "slug", "description",
    "startTime", "endTime", "duration", "timezone",
    "isRecurring", "rrule",
    "locationType", "locationUrl", "locationAddress", "platform",
    "thumbnail", "coverImage", "color",
    "published", "sendReminder",
    "metaTitle", "metaDescription", "ogImage",
  ];

  const data: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (body[key] !== undefined) {
      // Convert date strings to Date objects
      if (key === "startTime" || key === "endTime") {
        const rawDate = body[key];
        if (key === "endTime" && (rawDate === null || rawDate === "")) {
          data[key] = null;
          continue;
        }
        if (typeof rawDate !== "string" && typeof rawDate !== "number") {
          return NextResponse.json({ error: `${key} must be a valid ISO date` }, { status: 400 });
        }
        if (rawDate === "") {
          return NextResponse.json({ error: `${key} must be a valid ISO date` }, { status: 400 });
        }
        data[key] = new Date(rawDate);
      } else {
        data[key] = body[key];
      }
    }
  }

  const startTime = data.startTime instanceof Date ? data.startTime : existing.startTime;
  if (Number.isNaN(startTime.getTime())) {
    return NextResponse.json({ error: "Start time must be a valid ISO date" }, { status: 400 });
  }
  const endTime = data.endTime === null
    ? null
    : data.endTime instanceof Date
      ? data.endTime
      : existing.endTime;
  if (endTime && Number.isNaN(endTime.getTime())) {
    return NextResponse.json({ error: "End time must be a valid ISO date" }, { status: 400 });
  }
  if (endTime && endTime <= startTime) {
    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
  }

  const duration = data.duration ?? existing.duration;
  if (!Number.isInteger(duration) || Number(duration) <= 0) {
    return NextResponse.json({ error: "Duration must be a positive whole number" }, { status: 400 });
  }

  const timezone = data.timezone ?? existing.timezone;
  if (typeof timezone !== "string") {
    return NextResponse.json({ error: "Timezone must be a valid IANA timezone" }, { status: 400 });
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(startTime);
  } catch {
    return NextResponse.json({ error: "Timezone must be a valid IANA timezone" }, { status: 400 });
  }

  const isRecurring = data.isRecurring ?? existing.isRecurring;
  if (typeof isRecurring !== "boolean") {
    return NextResponse.json({ error: "isRecurring must be a boolean" }, { status: 400 });
  }
  const recurrence = validateEventRecurrence(
    isRecurring,
    data.rrule === undefined ? existing.rrule : data.rrule,
  );
  if (!recurrence.ok) {
    return NextResponse.json({ error: recurrence.error }, { status: 400 });
  }
  data.rrule = recurrence.normalizedRrule;

  try {
    const event = await db.event.update({
      where: { id },
      data,
    });

    return NextResponse.json(event);
  } catch {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
}

// DELETE /api/admin/events/[id] — delete event (cascades RSVPs and exceptions)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    await db.event.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
}
