/**
 * Regression for the hero -> pricing -> checkout path chain (PR2).
 *
 * The bug this guards: PricingPaths used to read `?path` only once on mount, so
 * a hero pill clicked AFTER it mounted (the normal case, since the hero sits
 * above pricing) never updated the goal. The fix broadcasts the selection on a
 * shared bus. These tests subscribe BEFORE selecting (mimicking pricing already
 * mounted with no `?path`), then assert the URL, the live subscriber, and the
 * checkout segment all land on the chosen goal — for both buyer paths.
 *
 * Node env, no DOM shim: a minimal `window` stub lets selectPathGoal mirror the
 * goal into the URL, and the bus is a plain EventTarget that runs under Node.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PATH_PARAM,
  parsePathGoal,
  checkoutPathSegment,
  selectPathGoal,
  subscribePathGoal,
} from "@/lib/hero-path";

type GlobalWithWindow = { window?: { location: { href: string }; history: { replaceState: (state: unknown, title: string, url: string) => void } } };

function installWindow(initialHref: string): void {
  let href = initialHref;
  (globalThis as GlobalWithWindow).window = {
    location: {
      get href() {
        return href;
      },
    },
    history: {
      replaceState: (_state: unknown, _title: string, url: string) => {
        href = url;
      },
    },
  };
}

function currentHref(): string {
  const win = (globalThis as GlobalWithWindow).window;
  if (!win) throw new Error("window stub missing");
  return win.location.href;
}

describe("hero-path wiring", () => {
  beforeEach(() => installWindow("https://fivemcoach.com/en"));
  afterEach(() => {
    delete (globalThis as GlobalWithWindow).window;
  });

  it("parsePathGoal narrows valid goals and rejects everything else", () => {
    expect(parsePathGoal("?path=server_owner")).toBe("server_owner");
    expect(parsePathGoal("?path=developer")).toBe("developer");
    expect(parsePathGoal("")).toBeNull();
    expect(parsePathGoal("?path=owner")).toBeNull();
    expect(parsePathGoal("?foo=bar")).toBeNull();
  });

  it("checkout segment carries the goal verbatim (hero == checkout vocabulary)", () => {
    expect(checkoutPathSegment("server_owner")).toBe("path=server_owner");
    expect(checkoutPathSegment("developer")).toBe("path=developer");
  });

  it.each(["server_owner", "developer"] as const)(
    "click after mount -> query + live subscriber + checkout for %s",
    (goal) => {
      // Pricing mounted first, with NO ?path yet.
      expect(parsePathGoal(new URL(currentHref()).search)).toBeNull();

      let received: string | null = null;
      const unsub = subscribePathGoal((g) => {
        received = g;
      });

      // Hero pill clicked AFTER the subscription exists (the regression case).
      selectPathGoal(goal);

      // 1. URL reflects the choice (survives share / reload / back-forward).
      expect(new URL(currentHref()).searchParams.get(PATH_PARAM)).toBe(goal);
      // 2. The already-mounted pricing subscriber received it immediately.
      expect(received).toBe(goal);
      // 3. The checkout URL for that goal carries path=<goal>.
      const checkoutHref = `/checkout?tier=elite&billing=yearly&${checkoutPathSegment(goal)}&step=1`;
      expect(checkoutHref).toContain(`path=${goal}`);

      unsub();
    },
  );

  it("unsubscribe stops further updates (no leak, no loop)", () => {
    let count = 0;
    const unsub = subscribePathGoal(() => {
      count += 1;
    });
    selectPathGoal("developer");
    expect(count).toBe(1);
    unsub();
    selectPathGoal("server_owner");
    expect(count).toBe(1);
  });
});

