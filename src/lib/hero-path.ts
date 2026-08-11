/**
 * Hero -> pricing path segmentation wiring.
 *
 * The hero pathway pills ("I run a server" / "I build and sell scripts") let a
 * buyer self-identify. That choice must reach PricingPaths even when it is
 * clicked AFTER PricingPaths has already mounted (the normal case: both live on
 * the same landing page). A one-shot `?path` read on mount cannot see a later
 * click, so selection is broadcast on a module-level EventTarget that both
 * components share through the client bundle. The same value is mirrored into
 * `?path=<goal>` so a shared/deep link still forks pricing on first render.
 *
 * `path` uses the SAME vocabulary getCheckoutHref threads into checkout
 * (server_owner | developer), so the signal is byte-identical hero -> pricing
 * -> checkout. No update loop: setGoal never re-broadcasts; the bus only fires
 * on an explicit pill click.
 *
 * Deliberately framework-free (no React, no window at module scope) so it runs
 * in the browser AND in the node test environment without a DOM shim.
 */

export type PathGoal = "server_owner" | "developer";

export const PATH_PARAM = "path";
export const PATH_EVENT = "fmc:pathchange";

// EventTarget + CustomEvent are globals in the browser and in Node 19+. Guard
// the constructor so importing this module can never throw in an exotic runtime.
const bus: EventTarget | null =
  typeof EventTarget !== "undefined" ? new EventTarget() : null;

/** Narrow an arbitrary search string's `?path` to a valid goal, else null. */
export function parsePathGoal(search: string): PathGoal | null {
  const value = new URLSearchParams(search).get(PATH_PARAM);
  return value === "server_owner" || value === "developer" ? value : null;
}

/** The checkout query segment that carries the goal (kept in one place so the
 *  hero, pricing and checkout can never drift apart). */
export function checkoutPathSegment(goal: PathGoal): string {
  return `${PATH_PARAM}=${goal}`;
}

/**
 * Record a pill selection: mirror it into the URL (so it survives share/reload
 * and back/forward) and broadcast it to any live subscriber (so pricing reacts
 * immediately, even post-mount). `replaceState` keeps a single history entry
 * per selection so back/forward never strands a stale goal.
 */
export function selectPathGoal(goal: PathGoal): void {
  if (typeof window !== "undefined") {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set(PATH_PARAM, goal);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* URL/history unavailable — broadcasting below still updates pricing */
    }
  }
  bus?.dispatchEvent(new CustomEvent<PathGoal>(PATH_EVENT, { detail: goal }));
}

/**
 * Subscribe to pill selections. Returns an unsubscribe function suitable for a
 * React effect cleanup. No-op (returns a no-op teardown) when EventTarget is
 * unavailable.
 */
export function subscribePathGoal(onChange: (goal: PathGoal) => void): () => void {
  if (!bus) return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<PathGoal>).detail;
    if (detail === "server_owner" || detail === "developer") onChange(detail);
  };
  bus.addEventListener(PATH_EVENT, handler);
  return () => bus.removeEventListener(PATH_EVENT, handler);
}

