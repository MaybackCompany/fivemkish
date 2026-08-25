// Opinly Analytics — browser-side wrapper around the `window.opinly` pixel.
//
// NOT the same integration as `src/lib/opinly.ts` (that one is the headless
// blog/content API, server-only, bearer-authenticated). This file only talks to
// the analytics pixel loaded by <OpinlyPixel /> in the root layout.
//
// The pixel is injected with next/script `afterInteractive`, so `window.opinly`
// does not exist during hydration. Every call here is therefore queued and
// flushed once the global appears — a `sign_up` fired in the first 200ms of a
// page must not be silently dropped.

import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { hasAnalyticsConsent } from "@/lib/consent";

/** Options accepted by `window.opinly.track`. */
export interface OpinlyTrackOptions {
  /** Dedup key. The same id from the browser and the server = ONE event. */
  externalEventId?: string;
}

interface OpinlyApi {
  /** Anonymous visitor id — the join key for server-side events. */
  anonId?: string;
  track(
    event: string,
    properties?: Record<string, unknown>,
    opts?: OpinlyTrackOptions,
  ): void;
  identify(user: { email: string; userId?: string }): void;
  page(): void;
}

declare global {
  interface Window {
    opinly?: OpinlyApi;
  }
}

/** Publishable, write-only pixel key. Safe in client code by design. */
export const OPINLY_PIXEL_KEY =
  process.env.NEXT_PUBLIC_OPINLY_PIXEL_KEY ??
  "pk-cKaVjSq7MDxl5JT3jxgxMvuZnl6dyiJYGF1nqe1";

export const OPINLY_PIXEL_SRC = "https://static.opinly.ai/p.js";

const DRAIN_INTERVAL_MS = 200;
const DRAIN_TIMEOUT_MS = 15_000;

let pending: Array<(api: OpinlyApi) => void> = [];
let drainTimer: ReturnType<typeof setInterval> | null = null;
let drainDeadline = 0;

function isNorthStarPreview(): boolean {
  return (
    typeof window !== "undefined" &&
    isNorthStarPreviewPath(window.location.pathname)
  );
}

function run(api: OpinlyApi, fn: (api: OpinlyApi) => void): void {
  // A public-route call may have been queued before navigation. Re-check when
  // draining so it cannot flush while the browser is inside the preview.
  if (!hasAnalyticsConsent() || isNorthStarPreview()) return;
  try {
    fn(api);
  } catch {
    // Analytics must never break a checkout, a signup, or a page render.
  }
}

function stopDraining(): void {
  if (drainTimer === null) return;
  clearInterval(drainTimer);
  drainTimer = null;
}

function startDraining(): void {
  drainDeadline = Date.now() + DRAIN_TIMEOUT_MS;
  if (drainTimer !== null) return;
  drainTimer = setInterval(() => {
    const api = window.opinly;
    if (api) {
      const queued = pending;
      pending = [];
      stopDraining();
      for (const fn of queued) run(api, fn);
      return;
    }
    // Script blocked (ad blocker, CSP, offline) — drop the queue rather than
    // poll forever and hold references to stale checkout state.
    if (Date.now() > drainDeadline) {
      pending = [];
      stopDraining();
    }
  }, DRAIN_INTERVAL_MS);
}

/** Run `fn` against the pixel now, or as soon as it finishes loading. */
function withOpinly(fn: (api: OpinlyApi) => void): void {
  if (typeof window === "undefined") return;
  if (!hasAnalyticsConsent()) return;
  if (isNorthStarPreview()) return;
  const api = window.opinly;
  if (api) {
    run(api, fn);
    return;
  }
  pending.push(fn);
  startDraining();
}

/** Record an event. Unknown names are allowed; only standard ones convert. */
export function opinlyTrack(
  event: string,
  properties?: Record<string, unknown>,
  opts?: OpinlyTrackOptions,
): void {
  withOpinly((api) => api.track(event, properties, opts));
}

/**
 * Link this visitor to a person. The FIRST identify wins server-side, so a
 * later call with a different email is a no-op rather than a correction.
 */
export function opinlyIdentify(user: {
  email: string;
  userId?: string | null;
}): void {
  if (!user.email) return;
  withOpinly((api) =>
    api.identify({
      email: user.email,
      ...(user.userId ? { userId: user.userId } : {}),
    }),
  );
}

/**
 * The visitor's anonymous id, or null if the pixel has not loaded yet. Pass it
 * to the server with a checkout request so a webhook-confirmed purchase can be
 * attributed back to this visitor's original campaign.
 */
export function opinlyAnonId(): string | null {
  if (typeof window === "undefined") return null;
  if (!hasAnalyticsConsent()) return null;
  if (isNorthStarPreview()) return null;
  return window.opinly?.anonId ?? null;
}

/** Drop work that was awaiting the pixel when consent is withdrawn. */
export function revokeOpinlyAnalytics(): void {
  pending = [];
  stopDraining();
}
