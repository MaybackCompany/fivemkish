"use client";

import { useEffect, useState } from "react";
import { Zap, Check, Loader2, X, ArrowRight, ShieldCheck } from "lucide-react";
import { formatMinorUnits } from "@/lib/pricing-matrix";

interface ConversionStatus {
  show: boolean;
  tierName?: string;
  tierSlug?: string;
  monthlyPrice?: number; // cents
  yearlyPrice?: number; // cents
  savingsYearly?: number; // cents
  daysOnPlan?: number;
  milestonesDone?: number;
}

type ActionState = "idle" | "loading" | "success" | "error";

const DISMISS_KEY = "qu_annual_cta_dismissed_at";
const DISMISS_TTL_DAYS = 7;

// DB tier amounts are denominated in USD (the PRICING matrix base currency).
const MATRIX_CURRENCY = "USD";

function formatAmount(cents: number | undefined): string {
  return formatMinorUnits(cents && cents > 0 ? cents : 0, MATRIX_CURRENCY);
}

/** Shared with BillingBannerSlot so the arbiter honors the same TTL. */
export function isAnnualConversionDismissed(): boolean {
  if (typeof window === "undefined") return false;
  const raw = window.localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const dismissedAt = Number(raw);
  if (Number.isNaN(dismissedAt)) return false;
  const ttlMs = DISMISS_TTL_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - dismissedAt < ttlMs;
}

/**
 * Dashboard nudge that converts engaged monthly/quarterly members to yearly.
 * Self-fetches status; renders null unless user meets engagement criteria.
 */
export function AnnualConversionBanner() {
  const [status, setStatus] = useState<ConversionStatus | null>(null);
  const [action, setAction] = useState<ActionState>("idle");
  const [actionError, setActionError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isAnnualConversionDismissed()) {
      setDismissed(true);
      return;
    }
    let cancelled = false;
    fetch("/api/me/conversion-cta")
      .then((r) => (r.ok ? r.json() : { show: false }))
      .then((data: ConversionStatus) => {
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

  async function handleConvert() {
    setAction("loading");
    setActionError(null);
    try {
      const res = await fetch("/api/billing/yearly-upgrade", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "Failed to switch to yearly billing");
      }
      setAction("success");
      setTimeout(() => window.location.reload(), 1400);
    } catch (err) {
      setAction("error");
      setActionError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  function handleDismiss() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    }
    setDismissed(true);
  }

  const savingsLabel = formatAmount(status.savingsYearly);
  const yearlyLabel = formatAmount(status.yearlyPrice);
  const monthlyLabel = formatAmount(status.monthlyPrice);

  return (
    <div className="mb-6 rounded-xl border border-accent/30 bg-accent/5 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/15">
          <Zap className="h-5 w-5 text-accent" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
            Save {savingsLabel} this year
          </div>
          <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
            You're {status.daysOnPlan} days in. Lock in {status.tierName} yearly.
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            One payment of <span className="font-medium text-foreground">{yearlyLabel}/year</span> replaces{" "}
            <span className="font-medium text-foreground">{monthlyLabel}/mo</span>. We apply a prorated credit for your current period. No re-checkout. One click.
          </p>

          {action === "error" && actionError && (
            <p className="mt-3 text-xs text-destructive">{actionError}</p>
          )}

          <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            <span>
              Ship It Guarantee. Your roadmap, reviews, and direct answers while you build. Cancel anytime, no lock-in.
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleConvert}
              disabled={action === "loading" || action === "success"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-70"
            >
              {action === "loading" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Switching...
                </>
              ) : action === "success" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  You're on yearly
                </>
              ) : (
                <>
                  Switch to yearly
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              disabled={action === "loading"}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Not now
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          disabled={action === "loading"}
          aria-label="Dismiss"
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

