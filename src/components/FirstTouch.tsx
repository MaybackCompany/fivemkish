"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  buildFirstTouch,
  decodeFirstTouch,
  encodeFirstTouch,
  FIRST_TOUCH_COOKIE,
  FIRST_TOUCH_MAX_AGE,
} from "@/lib/attribution";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

/**
 * T1.11 — client half of first-touch attribution.
 *
 * The middleware only writes the cookie for explicit ?utm_ arrivals, because a
 * tagged URL is already outside the Cloudflare edge cache and Set-Cookie costs
 * nothing there. Writing on a bare Referer would make the FIRST request of most
 * anonymous readers uncacheable, which is too high a price for the CDN.
 *
 * But bare links are how people actually share: a Discord message or a YouTube
 * description almost never carries UTM tags. Left to the middleware alone, the
 * majority of real channel traffic would land on a cached blog page and be
 * recorded as "direct" — the precise leak this task exists to close.
 *
 * So the referer-based touch is captured here instead, after hydration, where
 * it never touches the CDN response.
 *
 * localStorage AND a mirror cookie, deliberately:
 *   - the cookie is what the server can read (checkout, /go click logging)
 *   - localStorage is what survives the cookie being cleared by an intervening
 *     redirect, and is re-mirrored on the next page view
 * Either one alone loses data the other keeps.
 */

const STORAGE_KEY = "qu_ft";

function readCookie(name: string): string | undefined {
  return document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function writeCookie(value: string): void {
  // Not httpOnly by necessity: this is client-written. It holds channel names,
  // never anything sensitive, so readability costs nothing.
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${FIRST_TOUCH_COOKIE}=${value}; Max-Age=${FIRST_TOUCH_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
}

export function FirstTouch() {
  const pathname = usePathname();

  useEffect(() => {
    if (isNorthStarPreviewPath(pathname)) return;

    try {
      const fromCookie = decodeFirstTouch(readCookie(FIRST_TOUCH_COOKIE));
      const fromStorage = decodeFirstTouch(localStorage.getItem(STORAGE_KEY) ?? undefined);

      // Already known. Re-mirror if one side was lost (a cleared cookie after an
      // OTP round trip is the common case) and stop — first touch means first,
      // so a later visit must never overwrite it.
      if (fromCookie || fromStorage) {
        const known = fromCookie ?? fromStorage!;
        const encoded = encodeFirstTouch(known);
        if (!fromCookie) writeCookie(encoded);
        if (!fromStorage) localStorage.setItem(STORAGE_KEY, encoded);
        return;
      }

      const touch = buildFirstTouch(new URL(location.href), document.referrer || null);
      // null means a genuinely direct visit: record nothing, so the next visit
      // from a real channel can still claim the first touch.
      if (!touch) return;

      const encoded = encodeFirstTouch(touch);
      writeCookie(encoded);
      localStorage.setItem(STORAGE_KEY, encoded);
    } catch {
      // Private mode, blocked storage, or a hostile cookie string. Attribution
      // is never worth breaking a page render over.
    }
  }, [pathname]);

  return null;
}

export default FirstTouch;

