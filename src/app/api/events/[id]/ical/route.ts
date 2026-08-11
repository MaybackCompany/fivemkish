import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

function formatDateUTC(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function escapeICalText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

// GET /api/events/[id]/ical — download .ics file (no auth required)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const event = await db.event.findUnique({
      where: { id, published: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const dtStart = formatDateUTC(event.startTime);
    const dtEnd = event.endTime
      ? formatDateUTC(event.endTime)
      : formatDateUTC(new Date(event.startTime.getTime() + event.duration * 60000));

    // Build location string — never expose private meeting URLs in public iCal feed
    let location = "";
    if (event.locationUrl) location = "Online event";
    else if (event.locationAddress) location = event.locationAddress;

    const lines: string[] = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//QuasarUniversity//Events//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${event.id}@fivemcoach.com`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeICalText(event.title)}`,
    ];

    if (event.description) {
      lines.push(`DESCRIPTION:${escapeICalText(event.description)}`);
    }

    if (location) {
      lines.push(`LOCATION:${escapeICalText(location)}`);
    }

    if (event.isRecurring && event.rrule) {
      lines.push(`RRULE:${event.rrule}`);
    }

    lines.push(
      `DTSTAMP:${formatDateUTC(new Date())}`,
      `CREATED:${formatDateUTC(event.createdAt)}`,
      `LAST-MODIFIED:${formatDateUTC(event.updatedAt)}`,
      "END:VEVENT",
      "END:VCALENDAR"
    );

    const icsContent = lines.join("\r\n");

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      },
    });
  } catch (error) {
    console.error("Failed to generate iCal:", error);
    return NextResponse.json({ error: "Failed to generate calendar file" }, { status: 500 });
  }
}

