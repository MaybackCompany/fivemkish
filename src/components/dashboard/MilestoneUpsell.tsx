"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";

const STORAGE_KEY = "milestone-upsell-dismissed";

/** Shared with BillingBannerSlot so the arbiter honors the same dismissal. */
export function isMilestoneUpsellDismissed(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "true";
}

interface MilestoneUpsellProps {
  currentStep: number;
  permissionLevel: number;
}

export function MilestoneUpsell({ currentStep, permissionLevel }: MilestoneUpsellProps) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(localStorage.getItem(STORAGE_KEY) === "true");
  }, []);

  function handleDismiss() {
    localStorage.setItem(STORAGE_KEY, "true");
    setDismissed(true);
  }

  if (dismissed || currentStep < 3 || permissionLevel >= 3) return null;

  return (
    <div className="relative flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-4">
      <Zap className="h-4 w-4 shrink-0 text-accent" aria-hidden />

      <p className="flex-1 text-sm text-muted-foreground">
        Members get live support and faster progress.{" "}
        <Link
          href="/#pricing"
          className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          See plans &rarr;
        </Link>
      </p>

      <button
        onClick={handleDismiss}
        className="shrink-0 text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label="Dismiss upsell"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

