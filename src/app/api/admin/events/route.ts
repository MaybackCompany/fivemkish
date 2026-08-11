import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/events — list all events (including unpublished)
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const events = await db.event.findMany({
    orderBy: { startTime: "desc" },
    include: {
      _count: { select: { rsvps: true } },
      createdBy: {
        select: { id: true, displayName: true, avatar: true },
      },
    },
  });

  return NextResponse.json(events);
}

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// POST /api/admin/events — create event
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const {
    title,
    slug,
    description,
    startTime,
    endTime,
    duration,
    timezone,
    isRecurring,
    rrule,
    locationType,
    locationUrl,
    locationAddress,
    platform,
    thumbnail,
    coverImage,
    color,
    published,
    sendReminder,
    metaTitle,
    metaDescription,
    ogImage,
  } = body;

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  if (!startTime) {
    return NextResponse.json({ error: "Start time is required" }, { status: 400 });
  }

  const eventSlug = slug || generateSlug(title);

  // Check slug uniqueness
  const existing = await db.event.findUnique({ where: { slug: eventSlug } });
  if (existing) {
    return NextResponse.json({ error: "An event with this slug already exists" }, { status: 409 });
  }

  try {
    const event = await db.event.create({
      data: {
        title,
        slug: eventSlug,
        description: description || null,
        startTime: new Date(startTime),
        endTime: endTime ? new Date(endTime) : null,
        duration: duration ?? 60,
        timezone: timezone || "UTC",
        isRecurring: isRecurring ?? false,
        rrule: rrule || null,
        locationType: locationType || "online",
        locationUrl: locationUrl || null,
        locationAddress: locationAddress || null,
        platform: platform || null,
        thumbnail: thumbnail || null,
        coverImage: coverImage || null,
        color: color || null,
        published: published ?? true,
        sendReminder: sendReminder ?? true,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
        ogImage: ogImage || null,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("Failed to create event:", error);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}

