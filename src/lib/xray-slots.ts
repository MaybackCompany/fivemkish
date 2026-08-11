/**
 * T1.14 — Server X-Ray monthly capacity.
 *
 * The X-Ray is delivered by hand. That is not a limitation to hide, it is the
 * reason the scarcity is real: there is no version of this that scales by
 * adding a template, so the cap is a fact about the work rather than a
 * marketing device. Urgency only survives contact with a sceptical market when
 * it is true, and a counter that resets or quietly lets an eleventh sale through
 * would burn the credibility of everything else on the page.
 *
 * So the number here CLOSES checkout. It is not decoration.
 *
 * Two separate measurements, deliberately never added together:
 *   - sold      X-Ray tickets opened this calendar month
 *   - overflow  people who wanted one while the month was full
 * Overflow is demand evidence. Folding it into sales would flatter the numbers
 * and destroy the only signal that says whether the cap should move.
 */

/** Live X-Ray SKU. Verified against the catalogue: deliveryChannel = "ticket". */
export const XRAY_SLUG = "server-audit";

/**
 * Approved EUR catalogue target for the X-Ray. The product seed materializes
 * this into the USD base used by localized checkout pricing; keeping the target
 * here lets protected previews show the approved reference without copying a
 * display-price literal or reading the live product row.
 */
export const XRAY_EUR_TARGET_MINOR = 7_999;

/**
 * Owner decision, 2026-08-06 (DECISIONS.md, plan T0.5 h): 10 per calendar
 * month. Chosen as a number that can actually be delivered by hand, not a
 * number that maximises revenue on paper.
 */
export const XRAY_MONTHLY_CAP = 10;

/** Turnaround sold with the X-Ray, used to stamp ServiceTicket.slaDueAt. */
export const XRAY_SLA_DAYS = 7;

/** UTC month boundaries for `at`. UTC so the cap does not shift with the
 *  reader's timezone and briefly show 11 sold or 9. */
export function monthWindow(at: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1));
  const end = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1));
  return { start, end };
}

/** First day of next month, for the "opens again on" copy. */
export function nextOpenDate(at: Date): Date {
  return monthWindow(at).end;
}

export function slaDueFrom(at: Date): Date {
  return new Date(at.getTime() + XRAY_SLA_DAYS * 24 * 60 * 60 * 1000);
}

export interface SlotStatus {
  cap: number;
  sold: number;
  remaining: number;
  full: boolean;
  /** ISO date the next month's slots open, present only when full. */
  opensAt?: string;
}

export function slotStatus(sold: number, at: Date): SlotStatus {
  // Clamped: a manual DB insert or a race could push sold past the cap, and a
  // negative "remaining" rendered to a buyer is worse than a capped zero.
  const remaining = Math.max(0, XRAY_MONTHLY_CAP - sold);
  const full = remaining === 0;
  return {
    cap: XRAY_MONTHLY_CAP,
    sold,
    remaining,
    full,
    ...(full ? { opensAt: nextOpenDate(at).toISOString() } : {}),
  };
}

/**
 * Buyer-facing scarcity line.
 *
 * States the reason-why in the same breath as the number, because a bare
 * "3 left" in a market that has seen every fake countdown reads as a tactic.
 * The reason is true and checkable: we do these by hand.
 */
export type SlotCopyKey = "open" | "full";

export interface SlotCopyValues {
  cap: number;
  remaining: number;
  opensAt?: string;
}

/**
 * Selects the owner-locked scarcity format while the caller supplies localized
 * prose through next-intl (or a test formatter). Keeping the branch and values
 * here means every surface agrees on when checkout is open; keeping prose in
 * the catalog means /es and /fr never inherit an English capacity line.
 */
export function slotCopy(
  s: SlotStatus,
  format: (key: SlotCopyKey, values: SlotCopyValues) => string,
): string {
  if (s.full) {
    return format("full", {
      cap: s.cap,
      remaining: s.remaining,
      opensAt: s.opensAt,
    });
  }
  return format("open", { cap: s.cap, remaining: s.remaining });
}

