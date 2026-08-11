"use client";

import { useState } from "react";

interface SubscriptionBannerProps {
  status: string;
  cancelAtPeriodEnd: boolean;
  periodEndDate?: string | null;
  trialEndDate?: string | null;
  onResumeSubscription?: () => void;
}

export function SubscriptionBanner({
  status,
  cancelAtPeriodEnd,
  periodEndDate,
  trialEndDate,
  onResumeSubscription,
}: SubscriptionBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  let message = "";
  let variant: "warning" | "error" | "info" = "info";
  let action: { label: string; onClick: () => void } | null = null;

  if (status === "trialing" && trialEndDate) {
    const daysLeft = Math.max(
      0,
      Math.ceil((new Date(trialEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    );
    message = `Your free trial ends in ${daysLeft} day${daysLeft !== 1 ? "s" : ""}. Upgrade now to keep access.`;
    variant = "warning";
    action = {
      label: "Upgrade now",
      onClick: () => {
        window.location.href = "/pricing";
      },
    };
  } else if (status === "past_due") {
    message = "Your payment failed. Please update your payment method to avoid losing access.";
    variant = "error";
    action = {
      label: "Update payment",
      onClick: async () => {
        try {
          const res = await fetch("/api/billing/portal", { method: "POST" });
          const data = await res.json();
          if (data.url) window.location.href = data.url;
        } catch {
          /* fail silently, portal redirect is best-effort */
        }
      },
    };
  } else if (cancelAtPeriodEnd && periodEndDate) {
    const endDate = new Date(periodEndDate).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
    });
    message = `Your plan will be canceled on ${endDate}.`;
    variant = "info";
    if (onResumeSubscription) {
      action = { label: "Resume subscription", onClick: onResumeSubscription };
    }
  } else {
    return null;
  }

  const bgClasses: Record<string, string> = {
    warning: "bg-warning/15 border-warning/30 text-warning-foreground",
    error: "bg-destructive/10 border-destructive/30 text-destructive",
    info: "bg-info/10 border-info/30 text-info",
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${bgClasses[variant]}`}
      role="alert"
    >
      <p className="text-sm font-medium">{message}</p>
      <div className="flex items-center gap-2 shrink-0">
        {action && (
          <button
            onClick={action.onClick}
            className="rounded-md bg-foreground/10 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/20 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {action.label}
          </button>
        )}
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss notification"
          className="rounded-md p-1 hover:bg-foreground/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

