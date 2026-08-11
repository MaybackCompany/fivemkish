import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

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
  const body = await req.json();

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
      if ((key === "startTime" || key === "endTime") && body[key]) {
        data[key] = new Date(body[key]);
      } else {
        data[key] = body[key];
      }
    }
  }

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

