import type { NextRequest } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { notifyOwner } from "@/lib/owner-alert";

// ---------------------------------------------------------------------------
// POST /api/webhooks/cal — Cal.com booking notifications.
//
// Cal.com fires this when a booking is created on kishi/fivemaudit (and any
// other event type with this webhook attached). We VERIFY the HMAC signature
// before trusting the body, then persist a CalBooking row and DM the owner.
//
// The row is the point: until it existed a booked call left no queryable
// trace, so show rate, cancel rate and call-to-sale conversion could only be
// recalled, never measured. Persistence happens BEFORE the DM and is awaited,
// because a dropped DM costs a notification while a dropped row costs the
// measurement permanently.
//
// Signature: header `X-Cal-Signature-256` = hex HMAC-SHA256 of the RAW request
// body, keyed by the per-webhook secret configured in the Cal.com webhook UI
// (CAL_WEBHOOK_SECRET). Fail closed: no/invalid signature -> 401; no secret
// configured yet -> 503. A Cal "Ping" test and any non-booking trigger are
// acked with 200 and no action.
// ---------------------------------------------------------------------------

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CalWebhookEvent {
  triggerEvent?: string;
  payload?: {
    type?: string;
    title?: string;
    startTime?: string;
    endTime?: string;
    uid?: string;
    bookerUrl?: string;
    attendees?: Array<{ email?: string; name?: string; timeZone?: string }>;
    responses?: Record<string, { value?: unknown }>;
    organizer?: { email?: string; name?: string };
  };
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function firstResponseString(
  responses: Record<string, { value?: unknown }> | undefined,
  key: string,
): string | null {
  const v = responses?.[key]?.value;
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Cal sends ISO strings; a malformed one must not poison the whole write. */
function parseDate(v: string | undefined): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Booking triggers we persist, mapped to the status they leave on the row.
 * Anything else (PING, form triggers, meeting-ended) is acked and ignored.
 */
const BOOKING_STATUS: Readonly<Record<string, string>> = {
  BOOKING_CREATED: "created",
  BOOKING_RESCHEDULED: "rescheduled",
  BOOKING_CANCELLED: "cancelled",
};

/**
 * Write the booking, keyed on Cal's uid.
 *
 * Upsert rather than create: Cal retries until it gets a 2xx and reuses the uid
 * on reschedule, so a create would duplicate rows per delivery attempt. Returns
 * nothing and throws nothing the caller must handle — the caller logs.
 */
async function persistBooking(
  uid: string,
  status: string,
  p: NonNullable<CalWebhookEvent["payload"]>,
): Promise<void> {
  const attendee = Array.isArray(p.attendees) ? p.attendees[0] : undefined;
  const email = attendee?.email ?? firstResponseString(p.responses, "email");
  const name = attendee?.name ?? firstResponseString(p.responses, "name");

  // Best-effort account link. Most bookers have no account yet, so a miss is
  // the normal case, not an error.
  const user = email
    ? await db.user.findUnique({ where: { email }, select: { id: true } })
    : null;

  const fields = {
    eventType: p.type ?? null,
    title: p.title ?? "",
    status,
    startTime: parseDate(p.startTime),
    endTime: parseDate(p.endTime),
    timeZone: attendee?.timeZone ?? null,
    attendeeEmail: email,
    attendeeName: name,
    userId: user?.id ?? null,
    bookerUrl: p.bookerUrl ?? null,
    responsesJson: p.responses ? JSON.stringify(p.responses) : null,
    cancelledAt: status === "cancelled" ? new Date() : null,
  };

  await db.calBooking.upsert({
    where: { uid },
    create: { uid, ...fields },
    update: fields,
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  const raw = await req.text();

  // Fail closed: a real, configured secret is required before we trust anything.
  if (!secret || secret.startsWith("REPLACE_")) {
    console.error("[cal-webhook] CAL_WEBHOOK_SECRET not configured");
    return new Response("not configured", { status: 503 });
  }

  const sig = (req.headers.get("x-cal-signature-256") ?? "").trim();
  // Cal sends the literal "no-secret-provided" when the webhook has no secret set
  // in its dashboard — surface that clearly instead of a generic mismatch.
  if (sig === "no-secret-provided") {
    console.error("[cal-webhook] Cal webhook has no secret configured — set one in the Cal.com dashboard to match CAL_WEBHOOK_SECRET");
    return new Response("webhook secret not set in cal.com", { status: 401 });
  }
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  if (!sig || !timingSafeEqualHex(sig, expected)) {
    console.warn("[cal-webhook] invalid signature");
    return new Response("invalid signature", { status: 401 });
  }

  let evt: CalWebhookEvent;
  try {
    evt = JSON.parse(raw) as CalWebhookEvent;
  } catch {
    return new Response("bad json", { status: 400 });
  }

  const status = BOOKING_STATUS[evt.triggerEvent ?? ""];
  // Ping and non-booking triggers are acked silently.
  if (!status) {
    return new Response("ok", { status: 200 });
  }

  const p = evt.payload ?? {};

  // Persist first and await it. A cancel or reschedule is exactly the signal
  // the show-rate metric needs, so all three booking triggers write, not just
  // creation. Without a uid there is no idempotency key, so skip rather than
  // risk duplicate rows on retry.
  if (p.uid) {
    try {
      await persistBooking(p.uid, status, p);
    } catch (err) {
      // Never 500 back to Cal: a retry would re-fire the owner DM below, and
      // the signature is already verified so this is our bug, not a bad caller.
      console.error("[cal-webhook] persist failed:", err);
    }
  } else {
    console.warn("[cal-webhook] booking payload has no uid; not persisted");
  }

  // Only a new booking is DM-worthy; cancels and reschedules are recorded quietly.
  if (evt.triggerEvent !== "BOOKING_CREATED") {
    return new Response("ok", { status: 200 });
  }

  try {
    const attendee = Array.isArray(p.attendees) ? p.attendees[0] : undefined;
    const email = attendee?.email ?? firstResponseString(p.responses, "email");
    const name = attendee?.name ?? firstResponseString(p.responses, "name");

    void notifyOwner({
      kind: "cal_booking",
      source: "cal_booking",
      title: `New booking: ${p.title ?? p.type ?? "Cal.com call"}`,
      email,
      name,
      details: {
        When: p.startTime ? new Date(p.startTime).toUTCString() : "(unknown)",
        Event: p.type,
        Timezone: attendee?.timeZone,
      },
      url:
        p.bookerUrl ?? (p.uid ? `https://app.cal.com/booking/${p.uid}` : undefined),
    });
  } catch (err) {
    // Signature already verified — a formatting slip must not trigger Cal retries.
    console.error("[cal-webhook] handler error:", err);
  }

  return new Response("ok", { status: 200 });
}

