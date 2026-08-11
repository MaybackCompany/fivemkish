/**
 * T1.11 — outbound link attribution.
 *
 * The problem this exists to solve: Tebex, Discord and YouTube were linked
 * with bare hrefs, so a visitor arriving from any of them was indistinguishable
 * from direct traffic. Channel performance could be argued about but never
 * measured, and the 60-90 day test's headline number (H1: >=10 sales, by
 * channel) had no source of truth at all.
 *
 * Two halves, both required, because either alone leaks:
 *   - /go/<target> tags the OUTBOUND click, so we know we sent someone out
 *   - the first-touch cookie remembers the INBOUND channel across the whole
 *     90-day window, so a purchase weeks later still credits the right one
 *
 * EDGE-SAFE: imported by src/proxy.ts (Edge middleware runtime), so this module
 * must stay free of node:, Prisma and next/headers imports. Same contract as
 * public-routes.ts and crawler-ua.ts. Route handlers may import it too.
 */

import { DISCORD_INVITE_URL } from "@/lib/brand";

/** Outbound targets reachable as /go/<key>. */
export type GoTarget = "tebex" | "discord" | "youtube";

/**
 * Destination per target. Env-overridable so a channel can be repointed without
 * a deploy, with defaults taken from URLs already used elsewhere in this repo
 * (footer Discord invite, @quasarstore channel, the Quasar Store storefront)
 * rather than invented.
 */
export const GO_DESTINATIONS: Readonly<Record<GoTarget, string>> = {
  tebex: process.env.GO_URL_TEBEX ?? "https://www.quasar-store.com",
  discord: process.env.GO_URL_DISCORD ?? DISCORD_INVITE_URL,
  youtube: process.env.GO_URL_YOUTUBE ?? "https://www.youtube.com/@quasarstore",
};

export const GO_TARGETS = Object.keys(GO_DESTINATIONS) as GoTarget[];

export function isGoTarget(v: string): v is GoTarget {
  return Object.prototype.hasOwnProperty.call(GO_DESTINATIONS, v);
}

/**
 * First-touch attribution cookie.
 *
 * 90 days, matching the test window: a shorter TTL would silently drop the
 * slow-converting half of the funnel and make fast channels look better than
 * they are.
 *
 * lax, not strict: a visitor returning from Discord's or Stripe's domain must
 * still arrive carrying it. strict would drop the cookie on exactly the
 * cross-site navigations attribution is about, and the OTP/login round trip is
 * one of them — which is the specific leak this replaces.
 */
export const FIRST_TOUCH_COOKIE = "qu_ft";
export const FIRST_TOUCH_MAX_AGE = 60 * 60 * 24 * 90;

/** Recognised UTM keys, in the order they are written. */
export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export interface FirstTouch {
  /** utm_source, or the referring host when no UTM was present. */
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  /** ISO timestamp of the first touch. */
  ts?: string;
  /** Landing path of the first touch, for debugging bad tags. */
  path?: string;
}

/** Values are user-controlled URL text; cap and strip to keep rows sane. */
const MAX_VALUE = 120;

export function sanitizeUtmValue(v: string | null | undefined): string | undefined {
  if (typeof v !== "string") return undefined;
  // Strip control characters only, written as escapes: the literal form of
  // this class is a range from space to hyphen, which silently eats the
  // punctuation that appears in real campaign names.
  const clean = v.replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, MAX_VALUE);
  return clean.length > 0 ? clean : undefined;
}

/**
 * Build a first-touch record from a request's URL and referer.
 *
 * Falls back to the referring HOST when no UTM tags are present, so organic
 * arrivals from Discord or YouTube are still attributed instead of collapsing
 * into "direct" — that fallback is most of the real traffic, since people share
 * bare links far more often than tagged ones.
 *
 * Returns null when there is nothing worth remembering, so a genuinely direct
 * visit never overwrites an earlier, more informative touch.
 */
export function buildFirstTouch(url: URL, referer: string | null): FirstTouch | null {
  const p = url.searchParams;
  const touch: FirstTouch = {
    source: sanitizeUtmValue(p.get("utm_source")),
    medium: sanitizeUtmValue(p.get("utm_medium")),
    campaign: sanitizeUtmValue(p.get("utm_campaign")),
    content: sanitizeUtmValue(p.get("utm_content")),
    term: sanitizeUtmValue(p.get("utm_term")),
  };

  if (!touch.source && referer) {
    try {
      const host = new URL(referer).hostname.replace(/^www\./, "");
      // Self-referrals are internal navigation, not a channel.
      if (host && !host.endsWith("fivemcoach.com") && host !== "localhost") {
        touch.source = sanitizeUtmValue(host);
        touch.medium = touch.medium ?? "referral";
      }
    } catch {
      // Malformed Referer header: ignore rather than store garbage.
    }
  }

  if (!touch.source && !touch.campaign) return null;

  touch.ts = new Date().toISOString();
  touch.path = url.pathname.slice(0, MAX_VALUE);
  return touch;
}

/** Cookie payload. Compact JSON, since cookies are size-limited. */
export function encodeFirstTouch(t: FirstTouch): string {
  return encodeURIComponent(JSON.stringify(t));
}

export function decodeFirstTouch(raw: string | undefined): FirstTouch | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as FirstTouch;
  } catch {
    return null;
  }
}

/**
 * UTM parameters stamped on an outbound /go/ link.
 *
 * utm_source is the destination, not the origin: this tags OUR link on THEIR
 * property, so the value that helps is the one identifying where the click was
 * sent, matched by the inbound tag on the return trip.
 */
export function outboundUtm(target: GoTarget): Record<string, string> {
  return {
    utm_source: "fivemcoach",
    utm_medium: "referral",
    utm_campaign: `go_${target}`,
  };
}

/**
 * Compact the first touch for Stripe metadata.
 *
 * Stripe caps a metadata VALUE at 500 characters and silently rejects the whole
 * call if any value exceeds it, so this trims rather than trusting that campaign
 * names stay short. Returns {} when there is nothing to send, because an empty
 * metadata key is noise in every Stripe export forever.
 *
 * One key, not five: Stripe allows 50 keys per object and the checkout already
 * spends several on tier/billing/seats/path/intakeId. A single JSON blob keeps
 * headroom and keeps the attribution atomic — a partial touch is worse than
 * none, because it looks complete.
 */
export function firstTouchMetadata(t: FirstTouch | null): Record<string, string> {
  if (!t) return {};
  const compact: Record<string, string> = {};
  if (t.source) compact.s = t.source;
  if (t.medium) compact.m = t.medium;
  if (t.campaign) compact.c = t.campaign;
  if (t.content) compact.ct = t.content;
  if (t.term) compact.tm = t.term;
  if (t.ts) compact.t = t.ts;
  if (Object.keys(compact).length === 0) return {};

  const json = JSON.stringify(compact);
  return { utm: json.length > 480 ? json.slice(0, 480) : json };
}

/** Expand what firstTouchMetadata packed, for the webhook that stores it. */
export function parseFirstTouchMetadata(raw: string | undefined): FirstTouch | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Record<string, string>;
    if (!c || typeof c !== "object") return null;
    const t: FirstTouch = {
      source: c.s,
      medium: c.m,
      campaign: c.c,
      content: c.ct,
      term: c.tm,
      ts: c.t,
    };
    return t.source || t.campaign ? t : null;
  } catch {
    // A truncated blob is possible by construction above; losing it is fine,
    // throwing inside a Stripe webhook is not.
    return null;
  }
}

/** Absolute destination for /go/<target>, with UTM applied where supported. */
export function goDestination(target: GoTarget): string {
  const base = GO_DESTINATIONS[target];
  // Discord invite links break when given query params: discord.gg resolves the
  // invite code path only, and extra params have caused invalid-invite pages.
  // The click is already recorded server-side, so nothing is lost by omitting.
  if (target === "discord") return base;

  try {
    const url = new URL(base);
    for (const [k, v] of Object.entries(outboundUtm(target))) {
      url.searchParams.set(k, v);
    }
    return url.toString();
  } catch {
    return base;
  }
}

