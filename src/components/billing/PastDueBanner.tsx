"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";
import { AlertTriangle, X } from "@/components/icons";
import { localizedPath } from "@/lib/member-navigation";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { useUser } from "@/providers/UserProvider";

const DISMISS_KEY = "qu_past_due_dismissed_at";
const DISMISS_TTL_MS = 1000 * 60 * 60 * 6; // re-surface after 6 hours

/** Shared with BillingBannerSlot so the arbiter honors the same TTL. */
export function isPastDueBannerDismissed(): boolean {
  if (typeof window === "undefined") return false;
  const at = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
  return at > 0 && Date.now() - at < DISMISS_TTL_MS;
}

export function PastDueBanner() {
  const locale = useLocale();
  const pathname = usePathname();
  const isPreview = isNorthStarPreviewPath(pathname);
  const { user } = useUser();
  const [opening, setOpening] = useState(false);
  const [dismissedNow, setDismissedNow] = useState(false);
  const pastDue = user?.billingStatus === "past_due";

  const dismissed = dismissedNow || (() => {
    if (typeof window === "undefined") return false;
    const at = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
    return at > 0 && Date.now() - at < DISMISS_TTL_MS;
  })();

  if (
    isPreview ||
    !pastDue ||
    dismissed
  ) return null;

  async function handleUpdate() {
    setOpening(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }
      window.location.href = localizedPath(locale, "/account#membership");
    } catch {
      window.location.href = localizedPath(locale, "/account#membership");
    } finally {
      setOpening(false);
    }
  }

  function handleDismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissedNow(true);
  }

  return (
    <div className="sticky top-0 z-50 border-b border-destructive/30 bg-destructive/5 px-4 py-2.5 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0 flex-1 text-sm text-foreground">
          <span className="font-semibold">
            Your {user?.billingTierName ?? "membership"} payment failed.
          </span>{" "}
          <span className="text-muted-foreground">
            Update your card now to keep access uninterrupted.
          </span>
        </div>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={opening}
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 cursor-pointer"
        >
          {opening ? "Opening…" : "Update card"}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
