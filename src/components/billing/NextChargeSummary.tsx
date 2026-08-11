"use client";

import { CalendarClock } from "lucide-react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { BillingSubscription } from "./billing-hub-types";
import { formatBillingDate } from "./billing-hub-types";

interface NextChargeSummaryProps {
  subscription: BillingSubscription;
  portalLoading: boolean;
  onChangePlan: () => void;
  onOpenPortal: () => void;
}

const INTERVAL_SUFFIX: Record<string, string> = {
  monthly: "/month",
  quarterly: "/quarter",
  yearly: "/year",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  trialing: "Trial",
  past_due: "Past due",
  paused: "Paused",
};

/**
 * Plan summary card for the Billing Overview, styled to the prototype's
 * plan-card language: tier chip + status chip, a price hero, and the renews
 * (next charge) date. No card brand or last4 here.
 */
export function NextChargeSummary({
  subscription,
  portalLoading,
  onChangePlan,
  onOpenPortal,
}: NextChargeSummaryProps) {
  const amountLabel = formatMinorUnits(
    subscription.amountMinor,
    subscription.currency,
  );
  const intervalSuffix = INTERVAL_SUFFIX[subscription.interval] ?? "";
  const nextChargeDate = subscription.nextChargeAt
    ? formatBillingDate(subscription.nextChargeAt)
    : null;
  const statusLabel = STATUS_LABELS[subscription.status] ?? subscription.status;
  const statusClassName =
    subscription.status === "past_due"
      ? "bg-[var(--destructive-tint)] text-destructive"
      : subscription.status === "active"
        ? "bg-[var(--success-tint)] text-success"
        : "bg-[var(--warning-tint)] text-warning";

  return (
    <section
      aria-labelledby="billing-plan-heading"
      className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[var(--accent-tint)] px-2.5 py-0.5 text-xs font-semibold text-accent">
              {subscription.tier.name}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusClassName}`}
            >
              {statusLabel}
            </span>
          </div>

          <h2 id="billing-plan-heading" className="sr-only">
            {subscription.tier.name} plan
          </h2>

          <p className="mt-2 font-display text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-foreground">
            {amountLabel}
            {intervalSuffix && (
              <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">
                {intervalSuffix}
              </span>
            )}
          </p>

          {subscription.cancelAtPeriodEnd ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No further charges. Access ends{" "}
              <span className="font-medium text-foreground">
                {formatBillingDate(subscription.currentPeriodEnd)}
              </span>
              .
            </p>
          ) : nextChargeDate ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarClock className="h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span>
                Renews{" "}
                <span className="font-medium text-foreground">{nextChargeDate}</span>
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              {amountLabel} per {subscription.interval.replace("ly", "")}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onChangePlan}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Change plan
          </button>
          <button
            type="button"
            onClick={onOpenPortal}
            disabled={portalLoading}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            {portalLoading ? "Opening..." : "Manage in portal"}
          </button>
        </div>
      </div>
    </section>
  );
}

