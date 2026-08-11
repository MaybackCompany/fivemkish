"use client";

import { formatMinorUnits } from "@/lib/pricing-matrix";

interface TierFeature {
  text: string;
  included: boolean;
}

export interface TierData {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number; // cents
  yearlyPrice: number | null;
  featuresJson: string;
  isHighlighted: boolean;
  trialDays: number;
  position: number;
}

interface PlanCardProps {
  tier: TierData;
  interval: "monthly" | "yearly";
  isHighlighted: boolean;
  onSelect: (tierId: string) => void;
  isFree?: boolean;
  isCurrentPlan?: boolean;
  /** ISO 4217 code the tier amounts are denominated in. DB tier prices are USD. */
  currency?: string;
}

function parseFeatures(featuresJson: string): TierFeature[] {
  try {
    const parsed = JSON.parse(featuresJson);
    if (Array.isArray(parsed)) {
      return parsed.map((f: string | TierFeature) =>
        typeof f === "string" ? { text: f, included: true } : f
      );
    }
    return [];
  } catch {
    return [];
  }
}

function yearlySavingsPercent(monthly: number, yearly: number): number {
  const annualFromMonthly = monthly * 12;
  if (annualFromMonthly === 0) return 0;
  return Math.round(((annualFromMonthly - yearly) / annualFromMonthly) * 100);
}

export function PlanCard({
  tier,
  interval,
  isHighlighted,
  onSelect,
  isFree = false,
  isCurrentPlan = false,
  currency = "USD",
}: PlanCardProps) {
  const formatPrice = (amountMinor: number): string =>
    formatMinorUnits(amountMinor, currency);
  const features = parseFeatures(tier.featuresJson);
  const displayPrice = isFree
    ? 0
    : interval === "yearly" && tier.yearlyPrice != null
      ? tier.yearlyPrice
      : tier.price;

  const savings =
    !isFree && interval === "yearly" && tier.yearlyPrice != null
      ? yearlySavingsPercent(tier.price, tier.yearlyPrice)
      : 0;

  const perMonthPrice =
    interval === "yearly" && tier.yearlyPrice != null
      ? tier.yearlyPrice / 12
      : tier.price;

  return (
    <div
      className={`
        relative flex flex-col rounded-xl border bg-card p-6 transition-shadow
        ${isHighlighted
          ? "border-accent shadow-lg scale-[1.02] ring-1 ring-accent/30"
          : "border-border shadow-sm hover:shadow-md"
        }
      `}
    >
      {/* Most Popular badge */}
      {isHighlighted && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="rounded-full bg-accent px-4 py-1 text-xs font-bold text-accent-foreground whitespace-nowrap">
            Most Popular
          </span>
        </div>
      )}

      {/* Tier name & description */}
      <div className="mb-5">
        <h3 className="text-lg font-bold font-display text-foreground">
          {tier.name}
        </h3>
        {tier.description && (
          <p className="mt-1 text-sm text-muted-foreground">{tier.description}</p>
        )}
      </div>

      {/* Price */}
      <div className="mb-6">
        {isFree ? (
          <div className="flex items-baseline gap-1">
            <span className="text-4xl font-bold font-display text-foreground">
              Free
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold font-display text-foreground">
                {formatPrice(interval === "yearly" ? Math.round(perMonthPrice) : displayPrice)}
              </span>
              <span className="text-sm text-muted-foreground">/mo</span>
            </div>
            {interval === "yearly" && tier.yearlyPrice != null && (
              <div className="mt-1 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatPrice(tier.yearlyPrice)}/yr billed annually
                </span>
                {savings > 0 && (
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                    Save {savings}%
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* CTA Button */}
      <button
        onClick={() => onSelect(tier.id)}
        disabled={isCurrentPlan}
        aria-label={
          isCurrentPlan
            ? `${tier.name} is your current plan`
            : isFree
              ? `Join ${tier.name} for free`
              : `Get started with ${tier.name}`
        }
        className={`
          mb-6 w-full rounded-lg px-5 py-3 text-sm font-semibold transition-colors cursor-pointer
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
          disabled:opacity-50 disabled:cursor-not-allowed
          ${isCurrentPlan
            ? "bg-muted text-muted-foreground"
            : isHighlighted
              ? "bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-hover/90"
              : isFree
                ? "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
          }
        `}
      >
        {isCurrentPlan
          ? "Current Plan"
          : isFree
            ? "Join Free"
            : tier.trialDays > 0
              ? `Start ${tier.trialDays}-Day Free Trial`
              : "Get Started"
        }
      </button>

      {/* Features */}
      <ul className="flex-1 space-y-3" aria-label={`${tier.name} features`}>
        {features.map((feature, i) => (
          <li key={i} className="flex items-start gap-2.5">
            {feature.included ? (
              <svg
                className="mt-0.5 h-4 w-4 shrink-0 text-success"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                />
              </svg>
            )}
            <span
              className={`text-sm ${feature.included ? "text-foreground" : "text-muted-foreground/60"}`}
            >
              {feature.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

