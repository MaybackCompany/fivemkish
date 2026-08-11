"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Infinity as InfinityIcon, ShieldCheck, X, ArrowRight } from "lucide-react";
import { formatMinorUnits } from "@/lib/pricing-matrix";

interface LifetimeStatus {
  show: boolean;
  tierName?: string;
  tierSlug?: string;
  lifetimePrice?: number; // cents
  yearlyPrice?: number; // cents
  daysOnYearly?: number;
  milestonesDone?: number;
}

const DISMISS_KEY = "qu_lifetime_cta_dismissed_at";
const DISMISS_TTL_DAYS = 14;

// DB tier amounts are denominated in USD (the PRICING matrix base currency).
const MATRIX_CURRENCY = "USD";

function formatAmount(cents: number | undefined): string {
  return formatMinorUnits(cents && cents > 0 ? cents : 0, MATRIX_CURRENCY);
}

/** Shared with BillingBannerSlot so the arbiter honors the same TTL. */
export function isLifetimeUpsellDismissed(): boolean {
  if (typeof window === "undefined") return false;
  const raw = window.localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const dismissedAt = Number(raw);
  if (Number.isNaN(dismissedAt)) return false;
  const ttlMs = DISMISS_TTL_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - dismissedAt < ttlMs;
}

/**
 * Dashboard nudge that converts engaged yearly members to lifetime. Only fires
 * after 90+ days on yearly with 3+ milestones completed, proven momentum.
 */
export function LifetimeUpsellBanner() {
  const [status, setStatus] = useState<LifetimeStatus | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isLifetimeUpsellDismissed()) {
      setDismissed(true);
      return;
    }
    let cancelled = false;
    fetch("/api/me/lifetime-cta")
      .then((r) => (r.ok ? r.json() : { show: false }))
      .then((data: LifetimeStatus) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        if (!cancelled) setStatus({ show: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (dismissed || !status?.show) return null;

  function handleDismiss() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    }
    setDismissed(true);
  }

  const lifetimeLabel = formatAmount(status.lifetimePrice);
  const yearlyLabel = formatAmount(status.yearlyPrice);
  const checkoutHref = `/checkout?tier=${status.tierSlug}&billing=lifetime`;

  return (
    <div className="mb-6 rounded-xl border border-accent/30 bg-accent/5 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/15">
          <InfinityIcon className="h-5 w-5 text-accent" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
            {status.milestonesDone}+ milestones. Top 6% of members.
          </div>
          <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
            You're {status.daysOnYearly} days in. Go lifetime.
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            One payment of <span className="font-medium text-foreground">{lifetimeLabel}</span> replaces every future{" "}
            <span className="font-medium text-foreground">{yearlyLabel}/year</span> renewal. Locked in. No more billing cycles. Every future update, every new milestone, yours.
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            <span>
              Ship It Guarantee. Your roadmap, reviews, and direct answers while you build. Cancel anytime, no lock-in.
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href={checkoutHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Lock in lifetime
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Not now
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

