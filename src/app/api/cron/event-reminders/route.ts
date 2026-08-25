import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { EmailSender } from "@/lib/email/sender";
import { expandEventOccurrences } from "@/lib/events";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

// GET /api/cron/event-reminders
// Sends email reminders for events starting in the next 1–25 hours.
// Run this cron hourly. Deduplicates via EmailLog.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  // Window: events starting between 1h and 25h from now (sent ~24h before)
  const windowStart = new Date(now.getTime() + 1 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  try {
    const upcomingEvents = await db.event.findMany({
      where: {
        published: true,
        sendReminder: true,
        OR: [
          { exceptions: { some: { startTime: { gte: windowStart, lt: windowEnd } } } },
          { isRecurring: true, startTime: { lt: windowEnd } },
          { isRecurring: false, startTime: { gte: windowStart, lt: windowEnd } },
        ],
      },
      include: {
        exceptions: true,
        rsvps: {
          where: { reminderEmail: true, status: "going" },
          include: {
            user: {
              select: { id: true, email: true, displayName: true, emailOptOut: true },
            },
          },
        },
      },
    });

    let sent = 0;
    let skipped = 0;
    let occurrencesChecked = 0;

    for (const event of upcomingEvents) {
      const occurrences = expandEventOccurrences(
        event,
        event.exceptions,
        windowStart,
        windowEnd,
      );
      occurrencesChecked += occurrences.length;

      for (const occurrence of occurrences) {
        const eventDateStr = new Intl.DateTimeFormat("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: event.timezone ?? "UTC",
        }).format(occurrence.startTime);

        const eventUrl = `${SITE_URL}/calendar`;
        // EmailLog has no occurrence column, so the immutable original DTSTART
        // is part of the unique template key. A moved exception still dedupes
        // as the same logical occurrence.
        const emailLogTemplate = `event_reminder_${event.id}_${occurrence.originalStartTime.toISOString()}`;

        for (const rsvp of event.rsvps) {
          const user = rsvp.user;
          if (!user.email || user.emailOptOut) {
            skipped++;
            continue;
          }

          const alreadySent = await db.emailLog.findUnique({
            where: { userId_template: { userId: user.id, template: emailLogTemplate } },
          });

          if (alreadySent) {
            skipped++;
            continue;
          }

          try {
            const result = await EmailSender.send(
              "email.sendEventReminderEmail",
              { userId: user.id, email: user.email },
              {
                displayName: user.displayName ?? "there",
                eventTitle: occurrence.title,
                eventDate: eventDateStr,
                eventUrl,
              },
            );

            if (!result.success) {
              skipped++;
              continue;
            }

            await db.emailLog.create({
              data: { userId: user.id, template: emailLogTemplate },
            });

            sent++;
          } catch (err) {
            console.error(`[event-reminders] Failed to send reminder for event ${event.id} to user ${user.id}:`, err);
            skipped++;
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      eventsChecked: upcomingEvents.length,
      occurrencesChecked,
      remindersSent: sent,
      skipped,
    });
  } catch (err) {
    console.error("[event-reminders] Cron error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
