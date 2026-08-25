import type { ResolvedEntitlement } from "@/lib/access-control";
import { db } from "@/lib/db";

export const VIP_CALLS_PER_MONTH = 2;
export const VIP_CALL_REQUEST_EVENT = "vip-mentorship-request";
const ACTIVE_VIP_CALL_STATUSES = ["requested", "scheduled", "rescheduled"] as const;

export interface VipCallQuota {
  eligible: boolean;
  limit: number;
  used: number;
  remaining: number;
  resetAt: string;
}

function monthWindow(now: Date): { start: Date; end: Date; key: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const key = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
  return { start, end, key };
}

export function hasRecurringVipCalls(
  entitlement: Pick<ResolvedEntitlement, "tier" | "cadence">,
): boolean {
  return (
    entitlement.tier === "elite" &&
    (entitlement.cadence === "monthly" || entitlement.cadence === "yearly")
  );
}

export async function getVipCallQuota(
  userId: string,
  entitlement: Pick<ResolvedEntitlement, "tier" | "cadence">,
  now = new Date(),
): Promise<VipCallQuota> {
  const { start, end } = monthWindow(now);
  if (!hasRecurringVipCalls(entitlement)) {
    return {
      eligible: false,
      limit: 0,
      used: 0,
      remaining: 0,
      resetAt: end.toISOString(),
    };
  }

  const used = await db.calBooking.count({
    where: {
      userId,
      eventType: VIP_CALL_REQUEST_EVENT,
      status: { in: [...ACTIVE_VIP_CALL_STATUSES] },
      startTime: { gte: start, lt: end },
    },
  });

  return {
    eligible: true,
    limit: VIP_CALLS_PER_MONTH,
    used,
    remaining: Math.max(0, VIP_CALLS_PER_MONTH - used),
    resetAt: end.toISOString(),
  };
}

interface VipCallRequester {
  userId: string;
  email: string;
  name: string;
}

export interface VipCallReservation {
  id: string;
  status: "requested";
  slot: number;
  idempotent: boolean;
}

function requestIdFrom(responsesJson: string | null): string | null {
  if (!responsesJson) return null;
  try {
    const value = JSON.parse(responsesJson) as { requestId?: unknown };
    return typeof value.requestId === "string" ? value.requestId : null;
  } catch {
    return null;
  }
}

function isUniqueConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

/**
 * Claims one of two deterministic user/month slots. The database's unique `uid`
 * constraint is the authority: concurrent requests cannot create a third slot,
 * and the client request id only makes retries idempotent.
 */
export async function claimVipCallRequest(
  requester: VipCallRequester,
  requestId: string,
  now = new Date(),
): Promise<VipCallReservation | null> {
  const { start, key } = monthWindow(now);
  const responsesJson = JSON.stringify({ requestId });

  for (let slot = 1; slot <= VIP_CALLS_PER_MONTH; slot += 1) {
    const uid = `vip-call:${requester.userId}:${key}:${slot}`;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const existing = await db.calBooking.findUnique({ where: { uid } });
      if (existing) {
        if (
          ACTIVE_VIP_CALL_STATUSES.includes(
            existing.status as (typeof ACTIVE_VIP_CALL_STATUSES)[number],
          )
        ) {
          if (requestIdFrom(existing.responsesJson) === requestId) {
            return { id: existing.id, status: "requested", slot, idempotent: true };
          }
          break;
        }

        if (existing.status === "cancelled") {
          const reclaimed = await db.calBooking.updateMany({
            where: { id: existing.id, userId: requester.userId, status: "cancelled" },
            data: {
              status: "requested",
              startTime: start,
              attendeeEmail: requester.email,
              attendeeName: requester.name,
              responsesJson,
              cancelledAt: null,
            },
          });
          if (reclaimed.count === 1) {
            return { id: existing.id, status: "requested", slot, idempotent: false };
          }
          continue;
        }

        break;
      }

      try {
        const created = await db.calBooking.create({
          data: {
            uid,
            eventType: VIP_CALL_REQUEST_EVENT,
            title: "VIP private mentorship call request",
            status: "requested",
            startTime: start,
            attendeeEmail: requester.email,
            attendeeName: requester.name,
            userId: requester.userId,
            responsesJson,
          },
        });
        return { id: created.id, status: "requested", slot, idempotent: false };
      } catch (error) {
        if (!isUniqueConflict(error)) throw error;
      }
    }
  }

  return null;
}
