import { NextResponse } from "next/server";
import { resolveEntitlementForSession } from "@/lib/access-control";
import { resolveBillingTier } from "@/lib/billing-tier";
import { db } from "@/lib/db";
import { notifyOwner } from "@/lib/owner-alert";
import { getSession } from "@/lib/permissions";
import {
  claimVipCallRequest,
  getVipCallQuota,
  VIP_CALL_REQUEST_EVENT,
} from "@/lib/vip-call-quota";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIVE_STATUSES = ["requested", "scheduled", "rescheduled"];

async function requestBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = (await request.json()) as unknown;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function liveVipContext() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!session || !userId) {
    return { ok: false as const, response: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };
  }

  const billing = await resolveBillingTier(userId);
  const entitlement = await resolveEntitlementForSession(session, billing?.cadence ?? null);
  const quota = await getVipCallQuota(userId, entitlement);
  if (!quota.eligible) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ...quota, error: "Recurring private calls are included with monthly or yearly VIP." },
        { status: 403 },
      ),
    };
  }
  return { ok: true as const, session, userId, quota };
}

export async function POST(request: Request): Promise<Response> {
  const body = await requestBody(request);
  const requestId = body?.requestId;
  if (typeof requestId !== "string" || !UUID_PATTERN.test(requestId)) {
    return NextResponse.json({ error: "A valid request id is required." }, { status: 400 });
  }

  try {
    const context = await liveVipContext();
    if (!context.ok) return context.response;

    const reservation = await claimVipCallRequest(
      {
        userId: context.userId,
        email: context.session.user.email ?? "",
        name: context.session.user.name ?? context.session.user.username ?? "",
      },
      requestId,
    );
    if (!reservation) {
      const quota = await getVipCallQuota(context.userId, {
        tier: "elite",
        cadence: context.quota.eligible ? "monthly" : null,
      });
      return NextResponse.json(
        { ...quota, error: "Your two VIP calls for this month are already requested." },
        { status: 429 },
      );
    }

    const quota = await getVipCallQuota(context.userId, {
      tier: "elite",
      cadence: "monthly",
    });
    if (!reservation.idempotent) {
      await notifyOwner({
        kind: "cal_booking",
        source: "vip_call_request",
        title: "VIP private mentorship call requested",
        email: context.session.user.email,
        name: context.session.user.name ?? context.session.user.username,
        details: { reservationId: reservation.id, monthlySlot: reservation.slot },
      });
    }

    return NextResponse.json(
      { ...quota, status: reservation.status, reservationId: reservation.id },
      { status: reservation.idempotent ? 200 : 202 },
    );
  } catch (error) {
    console.error("[vip-call-booking] request failed", error);
    return NextResponse.json(
      { error: "The call request could not be recorded. Please try again." },
      { status: 503 },
    );
  }
}

export async function PATCH(request: Request): Promise<Response> {
  const body = await requestBody(request);
  const reservationId = body?.reservationId;
  const action = body?.action;
  if (
    typeof reservationId !== "string" ||
    (action !== "cancel" && action !== "reschedule")
  ) {
    return NextResponse.json({ error: "A valid reservation and action are required." }, { status: 400 });
  }

  try {
    const context = await liveVipContext();
    if (!context.ok) return context.response;
    const existing = await db.calBooking.findFirst({
      where: {
        id: reservationId,
        userId: context.userId,
        eventType: VIP_CALL_REQUEST_EVENT,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Call request not found." }, { status: 404 });
    }
    if (action === "reschedule") {
      const now = new Date();
      if (
        !existing.startTime ||
        existing.startTime.getUTCFullYear() !== now.getUTCFullYear() ||
        existing.startTime.getUTCMonth() !== now.getUTCMonth()
      ) {
        return NextResponse.json(
          { error: "Only a call request from the current month can be rescheduled." },
          { status: 409 },
        );
      }
    }

    const nextStatus = action === "cancel" ? "cancelled" : "requested";
    const changed = await db.calBooking.updateMany({
      where: {
        id: reservationId,
        userId: context.userId,
        status:
          action === "cancel"
            ? { in: ACTIVE_STATUSES }
            : { in: ["cancelled", ...ACTIVE_STATUSES] },
      },
      data: {
        status: nextStatus,
        cancelledAt: action === "cancel" ? new Date() : null,
        attendeeEmail: context.session.user.email ?? "",
        attendeeName: context.session.user.name ?? context.session.user.username ?? "",
      },
    });
    if (changed.count !== 1) {
      return NextResponse.json({ error: "Call request could not be updated." }, { status: 409 });
    }

    await notifyOwner({
      kind: "cal_booking",
      source: `vip_call_${action}`,
      title: `VIP private call request ${action === "cancel" ? "cancelled" : "reschedule requested"}`,
      email: context.session.user.email,
      name: context.session.user.name ?? context.session.user.username,
      details: { reservationId },
    });
    return NextResponse.json({ reservationId, status: nextStatus });
  } catch (error) {
    console.error("[vip-call-booking] update failed", error);
    return NextResponse.json({ error: "The call request could not be updated." }, { status: 503 });
  }
}
