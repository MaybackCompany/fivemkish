"use client";

import { useCallback, useEffect, useState, type ReactElement } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Check, CreditCard, ExternalLink } from "lucide-react";
import { SubscriptionBanner } from "@/components/billing/SubscriptionBanner";
import { UpgradeModal } from "@/components/billing/UpgradeModal";
import type { TierData } from "@/components/billing/PlanCard";
import { localizedPath } from "@/lib/member-navigation";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { LifetimeUpgradeCard } from "@/components/billing/LifetimeUpgradeCard";
import { LoadingState } from "@/components/ui/LoadingState";

interface SubscriptionData {
  id: string;
  status: string;
  interval: "monthly" | "quarterly" | "yearly";
  currency: string;
  amountMinor: number;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  currentPeriodStart: string | null;
  tier: {
    id: string;
    name: string;
    slug: string;
    price: number;
    yearlyPrice: number | null;
    features?: string[];
  };
}

interface LifetimeData {
  tierName: string;
  tierSlug: string;
  amountMinor: number;
  currency: string;
  purchasedAt: string;
  features: string[];
}

/** Price-hero interval suffix (full words, per the prototype). */
const INTERVAL_SUFFIX: Record<SubscriptionData["interval"], string> = {
  monthly: "/month",
  quarterly: "/quarter",
  yearly: "/year",
};

/** Active subscription states that read as "current" with a green dot. */
type StatusTone = "success" | "warning" | "destructive";

function statusMeta(
  status: string,
  cancelAtPeriodEnd: boolean,
): { label: string; tone: StatusTone } {
  if (cancelAtPeriodEnd) return { label: "Canceled", tone: "warning" };
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" };
    case "trialing":
      return { label: "Trialing", tone: "warning" };
    case "past_due":
      return { label: "Past due", tone: "warning" };
    case "canceled":
    case "cancelled":
      return { label: "Canceled", tone: "destructive" };
    default:
      return { label: "Active", tone: "success" };
  }
}

const DOT_COLOR: Record<StatusTone, string> = {
  success: "var(--success)",
  warning: "var(--warning)",
  destructive: "var(--destructive)",
};

function formatLongDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Pill that mirrors the prototype `.chip` (status) with a small color dot. */
function StatusChip({
  label,
  tone,
}: {
  label: string;
  tone: StatusTone;
}): ReactElement {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-2.5 text-xs font-medium text-foreground">
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: DOT_COLOR[tone] }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

/** Accent tier pill that mirrors the prototype `.chip-accent`. */
function TierChip({ name }: { name: string }): ReactElement {
  return (
    <span className="inline-flex h-6 items-center rounded-full border border-accent bg-[var(--accent-tint)] px-2.5 text-xs font-medium text-accent">
      {name}
    </span>
  );
}

/** Feature list mirroring the prototype `.plan-feats` (max 5, hide if empty). */
function PlanFeatures({ features }: { features: string[] }): ReactElement | null {
  const visible = features.filter((f) => f.trim().length > 0).slice(0, 5);
  if (visible.length === 0) return null;
  return (
    <ul className="mt-4 grid gap-2">
      {visible.map((feature) => (
        <li
          key={feature}
          className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground"
        >
          <Check
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
            aria-hidden="true"
          />
          {feature}
        </li>
      ))}
    </ul>
  );
}

export function MembershipSection(): ReactElement {
  const router = useRouter();
  const locale = useLocale();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [lifetime, setLifetime] = useState<LifetimeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [allTiers, setAllTiers] = useState<TierData[]>([]);

  const fetchSubscription = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/subscription");
      if (!res.ok) throw new Error("Failed to load subscription");
      const data: unknown = await res.json();
      const parsed =
        typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
      setSubscription((parsed.subscription as SubscriptionData) ?? null);
      setLifetime((parsed.lifetime as LifetimeData) ?? null);
    } catch {
      setError("Unable to load your subscription. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const handleManageBilling = useCallback(async () => {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      if (!res.ok) throw new Error("Failed to open billing portal");
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch {
      setError("Could not open billing portal. Please try again.");
    } finally {
      setPortalLoading(false);
    }
  }, []);

  const handleOpenUpgrade = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/tiers");
      if (!res.ok) throw new Error("Failed to load tiers");
      const data: TierData[] = await res.json();
      setAllTiers(data.filter((t) => t.price > 0));
      setShowUpgradeModal(true);
    } catch {
      setError("Could not load available plans.");
    }
  }, []);

  const handleUpgradeComplete = useCallback(() => {
    setShowUpgradeModal(false);
    fetchSubscription();
  }, [fetchSubscription]);

  // Real charge amount + currency resolved server-side from Stripe.
  // Never assume USD and never render a bare "$".
  const priceAmount = subscription
    ? formatMinorUnits(subscription.amountMinor, subscription.currency)
    : null;
  const priceSuffix = subscription
    ? INTERVAL_SUFFIX[subscription.interval] ?? subscription.interval
    : null;

  const renewLine = subscription
    ? subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd
      ? `Access until ${formatLongDate(subscription.currentPeriodEnd)}`
      : subscription.currentPeriodEnd
        ? `Renews ${formatLongDate(subscription.currentPeriodEnd)}`
        : null
    : null;

  const status = subscription
    ? statusMeta(subscription.status, subscription.cancelAtPeriodEnd)
    : null;

  return (
    <section
      id="membership"
      className="scroll-mt-24 rounded-[var(--r-card)] border border-border bg-card"
    >
      {/* Card head — credit-card icon + heading + Stripe note */}
      <div className="flex items-center gap-2.5 px-5 pt-5">
        <CreditCard className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-display text-[15px] font-semibold text-foreground">
          Membership
        </h2>
      </div>
      <p className="max-w-[62ch] px-5 pt-2 text-[13px] leading-relaxed text-muted-foreground text-pretty">
        Billing runs through Stripe. Card details never touch our servers.
      </p>

      <div className="px-5 pb-5 pt-4">
        {/* Lifetime tier upgrade with credit — renders only when eligible */}
        <LifetimeUpgradeCard />

        {/* Subscription banner (trial/past_due/canceling) */}
        {subscription && (
          <div className="mb-4">
            <SubscriptionBanner
              status={subscription.status}
              cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
              periodEndDate={subscription.currentPeriodEnd}
              trialEndDate={
                subscription.status === "trialing" ? subscription.currentPeriodEnd : null
              }
              onResumeSubscription={handleManageBilling}
            />
          </div>
        )}

        {loading ? (
          <LoadingState label="Loading membership..." />
        ) : error ? (
          <div className="rounded-[var(--r-card)] border border-destructive/30 bg-destructive/5 p-5 text-center">
            <p className="mb-4 text-[13px] leading-relaxed text-destructive">{error}</p>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                fetchSubscription();
              }}
              className="cursor-pointer rounded-[var(--r-ctl)] bg-accent px-5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Try again
            </button>
          </div>
        ) : subscription && status ? (
          <>
            {/* PLAN CARD */}
            <div className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TierChip name={subscription.tier.name} />
                <StatusChip label={status.label} tone={status.tone} />
              </div>

              <p className="mb-0.5 mt-2 font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-foreground">
                {priceAmount}
                <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">
                  {priceSuffix}
                </span>
              </p>

              {renewLine && (
                <p className="text-xs tabular-nums text-muted-foreground">{renewLine}</p>
              )}

              <PlanFeatures features={subscription.tier.features ?? []} />
            </div>

            {/* Action row */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleManageBilling}
                disabled={portalLoading}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-3.5 text-[13px] font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:translate-y-0 disabled:opacity-50"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {portalLoading ? "Opening..." : "Manage in Stripe portal"}
              </button>
              <button
                onClick={handleOpenUpgrade}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3.5 text-[13px] font-semibold text-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                View upgrades
              </button>
            </div>

            {/* Cancel — visually secondary, logic preserved */}
            {!subscription.cancelAtPeriodEnd && subscription.status !== "canceled" && (
              <div className="mt-3">
                <button
                  onClick={() => router.push(localizedPath(locale, "/billing/cancel"))}
                  className="cursor-pointer rounded-[var(--r-ctl)] text-xs font-medium text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Cancel subscription
                </button>
              </div>
            )}
          </>
        ) : lifetime ? (
          /* Lifetime purchase — no recurring billing */
          <>
            <div className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TierChip name={lifetime.tierName} />
                <StatusChip label="Lifetime" tone="success" />
              </div>

              <p className="mb-0.5 mt-2 font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-foreground">
                {formatMinorUnits(lifetime.amountMinor, lifetime.currency)}
                <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">
                  one-time
                </span>
              </p>

              <p className="text-xs text-muted-foreground">
                One-time payment, no renewal
              </p>

              <PlanFeatures features={lifetime.features} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link
                href={localizedPath(locale, "/services")}
                className="inline-flex h-9 items-center gap-2 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3.5 text-[13px] font-semibold text-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                View upgrades
              </Link>
            </div>
          </>
        ) : (
          /* No subscription and no lifetime — free plan, plan-card language */
          <div className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5">
            <p className="font-display text-[15px] font-semibold text-foreground">
              Unlock the full membership
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              Upgrade to unlock courses, live workshops, and the full community.
            </p>
            <Link
              href={localizedPath(locale, "/services")}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-3.5 text-[13px] font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View Plans
            </Link>
          </div>
        )}
      </div>

      {/* Upgrade modal */}
      {showUpgradeModal && subscription && (
        <UpgradeModal
          tiers={allTiers}
          currentTierId={subscription.tier.id}
          currentInterval={subscription.interval === "yearly" ? "yearly" : "monthly"}
          onClose={() => setShowUpgradeModal(false)}
          onChanged={handleUpgradeComplete}
        />
      )}
    </section>
  );
}

