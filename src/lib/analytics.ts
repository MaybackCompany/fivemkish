// posthog-js is browser-only — do NOT import at module level (corrupts SSR bundle).
// All posthog access is gated behind typeof window checks and lazy imports.

import { opinlyTrack, revokeOpinlyAnalytics } from "@/lib/opinly-pixel";
import { hasAnalyticsConsent } from "@/lib/consent";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import {
  normalizeMarketingProperties,
  type MarketingEventName,
  type MarketingEventProperties,
} from "@/lib/marketing-events";

type PostHogInstance = typeof import("posthog-js").default;
type PostHogCaptureResult = import("posthog-js").CaptureResult;

// PostHog's autocapture URL filter receives the absolute location.href rather
// than a pathname, so it needs an absolute-URL companion to the canonical
// isNorthStarPreviewPath predicate. before_send below remains the final guard.
const NORTH_STAR_PREVIEW_AUTOCAPTURE_URL_RE =
  /^https?:\/\/[^/]+\/(?:(?:en|es|fr|de|pt-BR)\/)?admin\/north-star(?:[/?#]|$)/;

let _posthog: PostHogInstance | null = null;
let initialized = false;

function dropNorthStarPreviewEvent(
  capture: PostHogCaptureResult | null,
): PostHogCaptureResult | null {
  if (!capture) return null;
  if (!hasAnalyticsConsent()) return null;

  const eventUrl = capture.properties.$current_url;
  if (typeof eventUrl === "string" && isNorthStarPreviewPath(eventUrl)) {
    return null;
  }

  if (
    typeof window !== "undefined" &&
    isNorthStarPreviewPath(window.location.pathname)
  ) {
    return null;
  }

  return capture;
}

async function getPostHog(): Promise<PostHogInstance | null> {
  if (typeof window === "undefined") return null;
  if (!_posthog) {
    const mod = await import("posthog-js");
    _posthog = mod.default;
  }
  return _posthog;
}

export async function initAnalytics(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!hasAnalyticsConsent()) return;
  if (isNorthStarPreviewPath(window.location.pathname)) return;

  if (initialized) {
    _posthog?.opt_in_capturing?.();
    return;
  }

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;

  // Outside production, skip analytics unless a host is explicitly set. The
  // dev rewrite proxy can't reach us.i.posthog.com (Node/undici fails the
  // connection), and localhost traffic shouldn't pollute production analytics.
  // Opt in locally with NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
  // (direct, no proxy — the browser reaches PostHog fine).
  const explicitHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (process.env.NODE_ENV !== "production" && !explicitHost) return;

  const ph = await getPostHog();
  if (!ph) return;
  if (!hasAnalyticsConsent()) return;

  ph.init(key, {
    api_host: explicitHost ?? "/ingest",
    ui_host: "https://us.i.posthog.com",
    capture_pageview: true,
    capture_pageleave: true,
    persistence: "localStorage+cookie",
    autocapture: {
      url_ignorelist: [NORTH_STAR_PREVIEW_AUTOCAPTURE_URL_RE],
    },
    before_send: dropNorthStarPreviewEvent,
  });

  initialized = true;
}

// Opinly counts a fixed set of event names as conversions. Our internal names
// are funnel-specific ("lead_magnet_submit"), so map the ones that ARE a
// standard conversion onto Opinly's vocabulary and forward those. Everything
// else stays PostHog-only — Opinly's pixel already autocaptures clicks, form
// submits and page views, so mirroring every internal event would only add
// noise.
//
// `purchase` is deliberately absent: it needs value + currency + a dedup id
// shared with the server, so the checkout success page fires it explicitly
// (see checkout/success/SuccessClient.tsx).
const OPINLY_STANDARD_EVENTS: Readonly<Record<string, string>> = {
  add_to_cart: "add_to_cart",
  remove_from_cart: "remove_from_cart",
  begin_checkout: "begin_checkout",
  add_payment_info: "add_payment_info",
  lead_magnet_submit: "generate_lead",
  quiz_lead_submit: "generate_lead",
  intake_email_captured: "generate_lead",
};

export function trackEvent(event: string, properties?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (!hasAnalyticsConsent()) return;
  if (isNorthStarPreviewPath(window.location.pathname)) return;

  // PostHog and Opinly are independent sinks: PostHog only records once the
  // visitor has accepted cookies and the lazy init has run, so it must not gate
  // the Opinly forward.
  if (_posthog) {
    try {
      _posthog.capture(event, properties);
    } catch {
      // Analytics should never break the app
    }
  }

  const standard = OPINLY_STANDARD_EVENTS[event];
  if (standard) opinlyTrack(standard, properties);
}

export function trackMarketingEvent<E extends MarketingEventName>(
  event: E,
  properties: MarketingEventProperties<E>,
): void {
  trackEvent(event, normalizeMarketingProperties(event, properties));
}

export function getPostHogSync(): PostHogInstance | null {
  if (!hasAnalyticsConsent()) return null;
  if (typeof window === "undefined") return null;
  if (isNorthStarPreviewPath(window.location.pathname)) return null;
  return _posthog;
}

/** Stop every client-side analytics sink after an explicit revocation. */
export function revokeAnalytics(): void {
  if (typeof window === "undefined") return;
  const googleRuntime = window as typeof window & {
    dataLayer?: unknown[];
    google_tag_manager?: unknown;
  };
  const mustReload = Boolean(
    _posthog ||
      window.opinly ||
      window.gtag ||
      googleRuntime.google_tag_manager ||
      googleRuntime.dataLayer?.length,
  );
  revokeOpinlyAnalytics();
  _posthog?.opt_out_capturing?.();
  _posthog?.reset?.();
  window.gtag?.("consent", "update", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  // Opinly and GTM patch global browser APIs and expose no complete teardown.
  // A reload is the only way to stop their already-executed autocapture code;
  // the persisted rejected choice keeps every loader off on the next document.
  if (mustReload) window.location.reload();
}
