"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Tag, X } from "lucide-react";
import { LOCALES, localePathPrefix } from "@/i18n/config";
import "./SiteBannerBar.css";

// Admin-managed discount ticker. Fetches client-side so static marketing pages
// stay static; renders as a slim FIXED bar at the very top (above the floating
// LandingNav) with the offer sliding e-commerce style. While shown it sets
// --promobar-h on <html> so the nav + content shift down by the bar height.
// Deadline counts down live; the bar removes itself the moment it expires.
// Dismissal sticks for the session.

interface BannerData {
  message: string;
  code: string | null;
  href: string;
  expiresAt: string | null;
}

const DISMISS_KEY = "qa_banner_dismissed";
const BAR_HEIGHT = "34px";
const REPEAT = 4;

function remaining(expiresAt: string): string | null {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const mins = Math.floor((ms % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

function setBarOffset(on: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty("--promobar-h", on ? BAR_HEIGHT : "0px");
}

export function SiteBannerBar() {
  const pathname = usePathname();
  const [banner, setBanner] = useState<BannerData | null>(null);
  const [countdown, setCountdown] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
    fetch("/api/banner")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.banner) setBanner(d.banner as BannerData);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!banner?.expiresAt) return;
    const tick = () => {
      const left = remaining(banner.expiresAt as string);
      setCountdown(left);
      if (!left) setBanner(null);
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [banner?.expiresAt]);

  // Over checkout a promo bar mid-payment is a distraction, and the code is
  // already prefilled through the CTA link.
  const onCheckout = pathname?.includes("/checkout") ?? false;
  const expired = Boolean(banner?.expiresAt && !countdown);
  const visible = Boolean(banner) && !dismissed && !onCheckout && !expired;

  // Toggle the layout offset var alongside visibility (and clear on unmount).
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  useEffect(() => {
    setBarOffset(visible);
    return () => setBarOffset(false);
  }, [visible]);

  if (!visible || !banner) return null;

  // localePrefix "as-needed" (2026-08-10): the first segment is only a locale
  // when it matches LOCALES — on an unprefixed en page like /pricing the first
  // segment is "pricing" and naive parsing built /pricing/services garbage.
  const firstSeg = pathname?.split("/")[1] || "";
  const bannerPrefix = (LOCALES as readonly string[]).includes(firstSeg)
    ? localePathPrefix(firstSeg)
    : "";
  const sep = banner.href.includes("?") ? "&" : "?";
  const href = `${bannerPrefix}${banner.href}${banner.code ? `${sep}code=${encodeURIComponent(banner.code)}` : ""}`;

  const item = (key: number) => (
    <span className="promobar-item" key={key}>
      <Tag className="promobar-tag" aria-hidden="true" />
      <span className="promobar-msg">{banner.message}</span>
      {banner.code && (
        <>
          <span className="promobar-dot" aria-hidden="true">
            •
          </span>
          <span className="promobar-ticket">
            <span className="promobar-ticket__label">Code</span>
            <span className="promobar-ticket__code">{banner.code}</span>
          </span>
        </>
      )}
      {countdown && (
        <>
          <span className="promobar-dot" aria-hidden="true">
            •
          </span>
          <span className="promobar-count">{countdown}</span>
        </>
      )}
      <span className="promobar-dot" aria-hidden="true">
        •
      </span>
      <span className="promobar-cta">Claim offer</span>
    </span>
  );

  const group = (key: number) => (
    <span className="promobar-group" key={key}>
      {Array.from({ length: REPEAT }, (_, i) => item(i))}
    </span>
  );

  return (
    <div className="promobar" role="region" aria-label="Site promotion">
      <Link
        href={href}
        className="promobar-link"
        aria-label={`${banner.message}${banner.code ? ` — use code ${banner.code}` : ""}`}
      >
        <div className="promobar-marquee" aria-hidden="true">
          <div className="promobar-track">
            {group(0)}
            {group(1)}
          </div>
        </div>
      </Link>
      <button
        type="button"
        aria-label="Dismiss promotion"
        className="promobar-x"
        onClick={() => {
          setDismissed(true);
          setBarOffset(false);
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            // Private mode; dismissal just won't persist.
          }
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

