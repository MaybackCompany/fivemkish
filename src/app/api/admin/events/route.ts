import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { validateEventRecurrence } from "@/lib/events";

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

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

// POST /api/admin/events — create event
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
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

  if (typeof title !== "string" || title.trim() === "") {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  if (typeof startTime !== "string" || startTime.trim() === "") {
    return NextResponse.json({ error: "Start time is required" }, { status: 400 });
  }

  const parsedStartTime = new Date(startTime);
  if (Number.isNaN(parsedStartTime.getTime())) {
    return NextResponse.json({ error: "Start time must be a valid ISO date" }, { status: 400 });
  }

  const parsedEndTime = endTime === null || endTime === undefined
    ? null
    : new Date(String(endTime));
  if (parsedEndTime && Number.isNaN(parsedEndTime.getTime())) {
    return NextResponse.json({ error: "End time must be a valid ISO date" }, { status: 400 });
  }
  if (parsedEndTime && parsedEndTime <= parsedStartTime) {
    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
  }

  const eventDuration = duration === undefined ? 60 : duration;
  if (!Number.isInteger(eventDuration) || Number(eventDuration) <= 0) {
    return NextResponse.json({ error: "Duration must be a positive whole number" }, { status: 400 });
  }

  const eventTimezone = timezone === undefined || timezone === "" ? "UTC" : timezone;
  if (typeof eventTimezone !== "string") {
    return NextResponse.json({ error: "Timezone must be a valid IANA timezone" }, { status: 400 });
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: eventTimezone }).format(parsedStartTime);
  } catch {
    return NextResponse.json({ error: "Timezone must be a valid IANA timezone" }, { status: 400 });
  }

  if (isRecurring !== undefined && typeof isRecurring !== "boolean") {
    return NextResponse.json({ error: "isRecurring must be a boolean" }, { status: 400 });
  }
  const recurrence = validateEventRecurrence(isRecurring ?? false, rrule);
  if (!recurrence.ok) {
    return NextResponse.json({ error: recurrence.error }, { status: 400 });
  }

  if (published !== undefined && typeof published !== "boolean") {
    return NextResponse.json({ error: "published must be a boolean" }, { status: 400 });
  }
  if (sendReminder !== undefined && typeof sendReminder !== "boolean") {
    return NextResponse.json({ error: "sendReminder must be a boolean" }, { status: 400 });
  }

  const eventSlug = typeof slug === "string" && slug ? slug : generateSlug(title.trim());

  // Check slug uniqueness
  const existing = await db.event.findUnique({ where: { slug: eventSlug } });
  if (existing) {
    return NextResponse.json({ error: "An event with this slug already exists" }, { status: 409 });
  }

  try {
    const event = await db.event.create({
      data: {
        title: title.trim(),
        slug: eventSlug,
        description: optionalString(description),
        startTime: parsedStartTime,
        endTime: parsedEndTime,
        duration: Number(eventDuration),
        timezone: eventTimezone,
        isRecurring: isRecurring ?? false,
        rrule: recurrence.normalizedRrule,
        locationType: optionalString(locationType) ?? "online",
        locationUrl: optionalString(locationUrl),
        locationAddress: optionalString(locationAddress),
        platform: optionalString(platform),
        thumbnail: optionalString(thumbnail),
        coverImage: optionalString(coverImage),
        color: optionalString(color),
        published: typeof published === "boolean" ? published : true,
        sendReminder: typeof sendReminder === "boolean" ? sendReminder : true,
        metaTitle: optionalString(metaTitle),
        metaDescription: optionalString(metaDescription),
        ogImage: optionalString(ogImage),
        createdById: session.user.id,
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("Failed to create event:", error);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}
