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
import {
  getConsent,
  onConsentChange,
  type ConsentChoice,
} from "@/lib/consent";

/**
 * T1.11 — client half of first-touch attribution.
 *
 * The middleware writes explicit ?utm_ and ?ref attribution only when an
 * accepted-consent cookie already exists. For a new visitor, this component
 * captures the still-visible landing URL after they accept.
 *
 * But bare links are how people actually share: a Discord message or a YouTube
 * description almost never carries UTM tags. Left to the middleware alone, the
 * majority of real channel traffic would land on a cached blog page and be
 * recorded as "direct" — the precise leak this task exists to close.
 *
 * Referer-based touch is also captured here after consent and hydration, where
 * it never touches the CDN response.
 *
 * localStorage AND a mirror cookie, deliberately:
 *   - the cookie is what the server can read (checkout, /go click logging)
 *   - localStorage is what survives the cookie being cleared by an intervening
 *     redirect, and is re-mirrored on the next page view
 * Either one alone loses data the other keeps.
 */

const STORAGE_KEY = "qu_ft";
const LEGACY_STORAGE_KEY = "fivemcoach:first-touch";
const REFERRAL_COOKIE = "qu_ref";
const REFERRAL_MAX_AGE = 60 * 60 * 24 * 30;

function readCookie(name: string): string | undefined {
  return document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function writeCookie(name: string, value: string, maxAge: number): void {
  // Not httpOnly by necessity: this is client-written. It holds channel names,
  // never anything sensitive, so readability costs nothing.
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${name}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
}

function clearAttribution(): void {
  for (const key of [STORAGE_KEY, LEGACY_STORAGE_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Cookie expiry below must still run when storage access is blocked.
    }
  }
  writeCookie(FIRST_TOUCH_COOKIE, "", 0);
  writeCookie(REFERRAL_COOKIE, "", 0);
}

function syncAttribution(): void {
  const url = new URL(location.href);
  const ref = url.searchParams.get("ref");
  if (
    ref &&
    /^[A-Za-z0-9_-]{4,64}$/.test(ref) &&
    !readCookie(REFERRAL_COOKIE)
  ) {
    writeCookie(REFERRAL_COOKIE, ref, REFERRAL_MAX_AGE);
  }

  const fromCookie = decodeFirstTouch(readCookie(FIRST_TOUCH_COOKIE));
  const fromStorage = decodeFirstTouch(localStorage.getItem(STORAGE_KEY) ?? undefined);

  if (fromCookie || fromStorage) {
    const encoded = encodeFirstTouch(fromCookie ?? fromStorage!);
    if (!fromCookie) writeCookie(FIRST_TOUCH_COOKIE, encoded, FIRST_TOUCH_MAX_AGE);
    if (!fromStorage) localStorage.setItem(STORAGE_KEY, encoded);
    return;
  }

  const touch = buildFirstTouch(url, document.referrer || null);
  if (!touch) return;

  const encoded = encodeFirstTouch(touch);
  writeCookie(FIRST_TOUCH_COOKIE, encoded, FIRST_TOUCH_MAX_AGE);
  localStorage.setItem(STORAGE_KEY, encoded);
}

export function FirstTouch() {
  const pathname = usePathname();

  useEffect(() => {
    if (isNorthStarPreviewPath(pathname)) return;

    const applyChoice = (choice: ConsentChoice | null) => {
      try {
        if (choice !== "accepted") {
          clearAttribution();
          return;
        }
        syncAttribution();
      } catch {
        // Attribution is never worth breaking a page render.
      }
    };

    applyChoice(getConsent());
    return onConsentChange(applyChoice);
  }, [pathname]);

  return null;
}

export default FirstTouch;
