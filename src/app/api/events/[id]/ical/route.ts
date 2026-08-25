import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateEventRecurrence } from "@/lib/events";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";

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

function publicLocation(locationUrl: string | null, locationAddress: string | null): string {
  if (locationUrl) return "Online event";
  return locationAddress ?? "";
}

// GET /api/events/[id]/ical — download a member event as an .ics file
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const entitlement = await resolveEntitlementForSession(session);
  if (entitlement.modules.events !== "unlocked") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const event = await db.event.findUnique({
      where: { id, published: true },
      include: { exceptions: { orderBy: { originalDate: "asc" } } },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const dtStart = formatDateUTC(event.startTime);
    const dtEnd = event.endTime
      ? formatDateUTC(event.endTime)
      : formatDateUTC(new Date(event.startTime.getTime() + event.duration * 60000));

    // Build location string — never expose private meeting URLs in public iCal feed
    const location = publicLocation(event.locationUrl, event.locationAddress);
    const recurrence = validateEventRecurrence(event.isRecurring, event.rrule);
    const validRrule = recurrence.ok ? recurrence.normalizedRrule : null;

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

    if (validRrule) {
      lines.push(`RRULE:${validRrule}`);
      const cancelledDates = event.exceptions
        .filter((exception) => exception.isCancelled)
        .map((exception) => formatDateUTC(exception.originalDate));
      if (cancelledDates.length > 0) {
        lines.push(`EXDATE:${cancelledDates.join(",")}`);
      }
    }

    lines.push(
      `DTSTAMP:${formatDateUTC(new Date())}`,
      `CREATED:${formatDateUTC(event.createdAt)}`,
      `LAST-MODIFIED:${formatDateUTC(event.updatedAt)}`,
      "END:VEVENT",
    );

    // RFC 5545 recurrence overrides share the parent UID and identify the
    // replaced instance with RECURRENCE-ID. Cancelled instances are already
    // represented by EXDATE above.
    if (validRrule) {
      for (const exception of event.exceptions) {
        if (exception.isCancelled) continue;
        const hasOverride =
          exception.title !== null ||
          exception.description !== null ||
          exception.startTime !== null ||
          exception.endTime !== null ||
          exception.duration !== null ||
          exception.locationUrl !== null ||
          exception.locationAddress !== null;
        if (!hasOverride) continue;

        const exceptionStart = exception.startTime ?? exception.originalDate;
        const exceptionDuration = exception.duration ?? event.duration;
        const exceptionEnd = exception.endTime
          ?? new Date(exceptionStart.getTime() + exceptionDuration * 60_000);
        const exceptionLocation = publicLocation(
          exception.locationUrl ?? event.locationUrl,
          exception.locationAddress ?? event.locationAddress,
        );

        lines.push(
          "BEGIN:VEVENT",
          `UID:${event.id}@fivemcoach.com`,
          `RECURRENCE-ID:${formatDateUTC(exception.originalDate)}`,
          `DTSTART:${formatDateUTC(exceptionStart)}`,
          `DTEND:${formatDateUTC(exceptionEnd)}`,
          `SUMMARY:${escapeICalText(exception.title ?? event.title)}`,
        );
        const exceptionDescription = exception.description ?? event.description;
        if (exceptionDescription) {
          lines.push(`DESCRIPTION:${escapeICalText(exceptionDescription)}`);
        }
        if (exceptionLocation) {
          lines.push(`LOCATION:${escapeICalText(exceptionLocation)}`);
        }
        lines.push(
          `DTSTAMP:${formatDateUTC(new Date())}`,
          `LAST-MODIFIED:${formatDateUTC(exception.updatedAt)}`,
          "END:VEVENT",
        );
      }
    }

    lines.push("END:VCALENDAR");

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
