"use client";

import { CheckCircle2 } from "lucide-react";
import type { BillingSubscription } from "./billing-hub-types";

interface CurrentPlanCardProps {
  subscription: BillingSubscription;
}

/**
 * "What this unlocks" card: ties the plan's feature list to billing so the
 * member sees the value their subscription keeps active.
 */
export function CurrentPlanCard({ subscription }: CurrentPlanCardProps) {
  const features = subscription.tier.features;
  if (features.length === 0) return null;

  return (
    <section
      aria-labelledby="billing-unlocks-heading"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <h3
        id="billing-unlocks-heading"
        className="font-display text-base font-semibold text-foreground"
      >
        What your plan unlocks
      </h3>
      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-success"
              aria-hidden
            />
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

