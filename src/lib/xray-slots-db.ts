import { db } from "@/lib/db";
import { XRAY_SLUG, monthWindow, slotStatus, type SlotStatus } from "@/lib/xray-slots";

/**
 * T1.14 — DB-backed half of the X-Ray cap.
 *
 * Split from xray-slots.ts so the constants, the month maths and the buyer copy
 * stay importable by client components and by tests without dragging Prisma in.
 */

/**
 * X-Rays sold this calendar month.
 *
 * Counted from ServiceTicket, not Purchase: the ticket is the unit of work, it
 * is what a human has to deliver, and cancelled tickets free their slot back up.
 * Counting purchases would keep a refunded sale occupying capacity forever.
 */
export async function xraySlotStatus(at: Date = new Date()): Promise<SlotStatus> {
  const { start, end } = monthWindow(at);
  const sold = await db.serviceTicket.count({
    where: {
      openedAt: { gte: start, lt: end },
      status: { not: "cancelled" },
      product: { slug: XRAY_SLUG },
    },
  });
  return slotStatus(sold, at);
}

/**
 * Record someone who wanted an X-Ray while the month was full.
 *
 * Never throws into the caller: this runs on the path where we are already
 * telling someone "no", and failing their request twice over a metric would be
 * indefensible.
 */
export async function recordXrayOverflow(input: {
  email?: string | null;
  firstTouchSource?: string | null;
}): Promise<void> {
  try {
    await db.xrayOverflow.create({
      data: {
        email: input.email?.trim().slice(0, 191) || null,
        firstTouchSource: input.firstTouchSource ?? null,
      },
    });
  } catch (err) {
    console.error("[xray-slots] overflow log failed:", err);
  }
}

