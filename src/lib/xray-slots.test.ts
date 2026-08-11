/**
 * T1.14 — X-Ray monthly capacity.
 *
 * The cap closes checkout, so an off-by-one here either sells work we cannot
 * deliver or refuses money we could have taken. Both are worse than the bug
 * looking small.
 */
import { describe, it, expect } from "vitest";
import {
  XRAY_MONTHLY_CAP,
  XRAY_SLUG,
  monthWindow,
  nextOpenDate,
  slaDueFrom,
  slotCopy,
  slotStatus,
} from "./xray-slots";

const AUG = new Date("2026-08-15T12:00:00.000Z");

const englishSlotCopy = (
  key: "open" | "full",
  values: { cap: number; remaining: number; opensAt?: string },
) =>
  key === "open"
    ? `${values.cap} this month. ${values.remaining} left. We do these by hand and there is no version of this that scales by adding a template.`
    : `This month is full. ${values.cap} X-Rays a month is what we can deliver by hand, and there is no version of this that scales by adding a template. Slots reopen on ${values.opensAt}.`;

describe("slot counting", () => {
  it("reports what is left below the cap", () => {
    const s = slotStatus(3, AUG);
    expect(s).toMatchObject({ cap: 10, sold: 3, remaining: 7, full: false });
    expect(s.opensAt).toBeUndefined();
  });

  it("closes exactly at the cap, not one past it", () => {
    expect(slotStatus(XRAY_MONTHLY_CAP - 1, AUG).full).toBe(false);
    expect(slotStatus(XRAY_MONTHLY_CAP, AUG).full).toBe(true);
  });

  it("clamps an over-sold month instead of showing a negative", () => {
    // A manual DB insert or a race can push sold past the cap. "-2 left" on a
    // sales page is worse than a capped zero.
    const s = slotStatus(13, AUG);
    expect(s.remaining).toBe(0);
    expect(s.full).toBe(true);
  });

  it("tells a full month when it opens again", () => {
    expect(slotStatus(10, AUG).opensAt).toBe("2026-09-01T00:00:00.000Z");
  });
});

describe("month boundaries", () => {
  it("uses UTC, so the count does not shift with the reader's timezone", () => {
    const { start, end } = monthWindow(AUG);
    expect(start.toISOString()).toBe("2026-08-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });

  it("rolls over the year correctly", () => {
    expect(nextOpenDate(new Date("2026-12-20T00:00:00.000Z")).toISOString()).toBe(
      "2027-01-01T00:00:00.000Z",
    );
  });

  it("the first instant of a month is inside it, the last is not the next", () => {
    const { start, end } = monthWindow(new Date("2026-08-01T00:00:00.000Z"));
    expect(start.toISOString()).toBe("2026-08-01T00:00:00.000Z");
    expect(end.getTime()).toBeGreaterThan(start.getTime());
  });
});

describe("sla", () => {
  it("stamps the turnaround from the moment of sale", () => {
    expect(slaDueFrom(new Date("2026-08-01T00:00:00.000Z")).toISOString()).toBe(
      "2026-08-08T00:00:00.000Z",
    );
  });
});

describe("buyer copy", () => {
  it("always states the reason-why next to the number", () => {
    // A bare "3 left" in a market that has seen every fake countdown reads as a
    // tactic. The reason is what makes it credible, and it is checkable: the
    // work is manual.
    const open = slotCopy(slotStatus(7, AUG), englishSlotCopy);
    expect(open).toContain("3 left");
    expect(open).toMatch(/by hand/i);

    const full = slotCopy(slotStatus(10, AUG), englishSlotCopy);
    expect(full).toMatch(/by hand/i);
  });

  it("a full month gives the measured reopen date without inventing a waitlist", () => {
    const full = slotCopy(slotStatus(10, AUG), englishSlotCopy);
    expect(full).toContain("This month is full.");
    expect(full).toContain("Slots reopen on 2026-09-01T00:00:00.000Z.");
    expect(full).not.toMatch(/leave your email|waitlist/i);
  });

  it("never promises a rate the cap contradicts", () => {
    expect(slotCopy(slotStatus(0, AUG), englishSlotCopy)).toContain(`${XRAY_MONTHLY_CAP} this month`);
  });
});

describe("sku binding", () => {
  it("points at the live ticket-delivered SKU", () => {
    // Verified against the live catalogue: server-audit is LIVE with
    // deliveryChannel "ticket". server-xray-audit is a retired slug and would
    // silently match nothing, leaving the cap permanently open.
    expect(XRAY_SLUG).toBe("server-audit");
  });
});

