"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { formatMinorUnits, PRICING } from "@/lib/pricing-matrix";

interface UpgradePromptProps {
  currentTierSlug: string;
  memberDays: number;
  milestonesCompleted: number;
}

const DISMISS_KEY = "quasar_upgrade_prompt_dismissals";
const MAX_DISMISSALS = 3;

/** Shared with BillingBannerSlot so the arbiter honors the same cap. */
export function isUpgradePromptExhausted(): boolean {
  if (typeof window === "undefined") return false;
  return parseInt(localStorage.getItem(DISMISS_KEY) ?? "0", 10) >= MAX_DISMISSALS;
}

/**
 * Dashboard upgrade prompt for Builder members.
 * Shows max 3 times total. Dismissable.
 */
export function UpgradePrompt({
  currentTierSlug,
  memberDays,
  milestonesCompleted,
}: UpgradePromptProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show for Builder members who have been around 30+ days or completed 3+ milestones
    if (currentTierSlug !== "pro") return;
    if (memberDays < 30 && milestonesCompleted < 3) return;

    if (isUpgradePromptExhausted()) return;

    setVisible(true);
  }, [currentTierSlug, memberDays, milestonesCompleted]);

  function dismiss() {
    const current = parseInt(localStorage.getItem(DISMISS_KEY) ?? "0", 10);
    localStorage.setItem(DISMISS_KEY, String(current + 1));
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="relative rounded-xl border border-accent/30 bg-accent/5 p-5">
      <button
        onClick={dismiss}
        className="absolute top-3 right-3 p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label="Dismiss upgrade prompt"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15">
          <Sparkles className="h-4 w-4 text-accent" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Want the team on your build?
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Elite members get a kickoff call and roadmap in 48h, monthly Live Sessions, VPS hosting, and answers under 24h Mon-Fri.
          </p>
          <Link
            href="/checkout?tier=elite&billing=monthly"
            className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Upgrade to Elite, {formatMinorUnits(PRICING.elite.monthly.USD, "USD")}/mo
          </Link>
        </div>
      </div>
    </div>
  );
}

