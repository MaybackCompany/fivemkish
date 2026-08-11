"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Infinity as InfinityIcon, Sparkles } from "lucide-react";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { LoadingState } from "@/components/ui/LoadingState";
import { BillingBannerSlot } from "@/components/billing/BillingBannerSlot";
import { CurrentPlanCard } from "@/components/billing/CurrentPlanCard";
import { NextChargeSummary } from "@/components/billing/NextChargeSummary";
import { UndoCancelBanner } from "@/components/billing/UndoCancelBanner";
import { UpgradeModal } from "@/components/billing/UpgradeModal";
import type { TierData } from "@/components/billing/PlanCard";
import { localizedPath } from "@/lib/member-navigation";
import { useUser } from "@/providers/UserProvider";
import type { BillingLifetime, BillingSubscription } from "./billing-hub-types";
import { formatBillingDate, readApiError } from "./billing-hub-types";

/**
 * Billing Overview: next charge, current plan value, banner zone, and the
 * cancel entry point. Lifetime members get a lifetime card with no charge
 * line, no cancel, and no upsells. Free members get a quiet upgrade card.
 */
export function BillingOverviewTab() {
  const locale = useLocale();
  const { user: me, loading: userLoading } = useUser();

  const [subscription, setSubscription] = useState<BillingSubscription | null>(null);
  const [lifetimeData, setLifetimeData] = useState<BillingLifetime | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [allTiers, setAllTiers] = useState<TierData[]>([]);

  // isLifetime from UserProvider (DB flag set by webhook). Fall back to the
  // API lifetime field so the card also shows if the DB flag was somehow
  // missed (edge case) but a completed purchase row exists.
  const isLifetime = (me?.isLifetime ?? false) || lifetimeData !== null;

  const fetchSubscription = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/billing/subscription");
      if (!res.ok) throw new Error("Failed to load subscription");
      const data: unknown = await res.json();
      const parsed =
        typeof data === "object" && data !== null
          ? (data as Record<string, unknown>)
          : {};
      const sub =
        "subscription" in parsed
          ? (parsed.subscription as BillingSubscription | null)
          : null;
      const lt =
        "lifetime" in parsed
          ? (parsed.lifetime as BillingLifetime | null)
          : null;
      setSubscription(sub);
      setLifetimeData(lt);
    } catch {
      setError("We could not load your plan. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const handleOpenPortal = useCallback(async () => {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data: unknown = await res.json();
      if (!res.ok) {
        throw new Error(readApiError(data, "Could not open the billing portal."));
      }
      const url =
        typeof data === "object" && data !== null && "url" in data
          ? String((data as { url: unknown }).url)
          : null;
      if (url) {
        window.location.href = url;
        return;
      }
      throw new Error("Could not open the billing portal.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open the billing portal.",
      );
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
      setError("Could not load available plans. Please retry.");
    }
  }, []);

  if (loading || userLoading) {
    return <LoadingState label="Loading your plan..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchSubscription();
        }}
      />
    );
  }

  // Lifetime members: lifetime card, no next charge, no cancel, no upsells.
  if (isLifetime) {
    const tierLabel = lifetimeData?.tierName ?? "Lifetime access";
    return (
      <section
        aria-labelledby="billing-lifetime-heading"
        className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)]">
            <InfinityIcon className="h-5 w-5 text-accent" aria-hidden />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="billing-lifetime-heading"
                className="font-display text-xl font-bold text-foreground"
              >
                {tierLabel}
              </h2>
              <span className="inline-flex items-center rounded-full bg-[var(--accent-tint)] px-2.5 py-0.5 text-xs font-semibold text-accent">
                Lifetime
              </span>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              You paid once and you are set. No renewals, no future charges.
              Every course, update, and community space stays unlocked.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Free members: quiet upgrade card.
  if (!subscription) {
    return (
      <section
        aria-labelledby="billing-free-heading"
        className="rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Sparkles className="h-5 w-5 text-muted-foreground" aria-hidden />
          </div>
          <div>
            <h2
              id="billing-free-heading"
              className="font-display text-xl font-bold text-foreground"
            >
              You are on the Free plan
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              No charges, no saved cards. Upgrade when you want full access to
              courses, live workshops, and the community.
            </p>
            <Link
              href={localizedPath(locale, "/#pricing")}
              className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View plans
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Pending cancellation: persistent undo banner through period end */}
      {subscription.cancelAtPeriodEnd && (
        <UndoCancelBanner
          endDateLabel={formatBillingDate(subscription.currentPeriodEnd)}
          onUndone={() => {
            setLoading(true);
            fetchSubscription();
          }}
        />
      )}

      <NextChargeSummary
        subscription={subscription}
        portalLoading={portalLoading}
        onChangePlan={handleOpenUpgrade}
        onOpenPortal={handleOpenPortal}
      />

      <CurrentPlanCard subscription={subscription} />

      {/* Banner zone: one highest-priority billing banner only */}
      <BillingBannerSlot />

      {/* Destructive zone */}
      {!subscription.cancelAtPeriodEnd && subscription.status !== "canceled" && (
        <div className="border-t border-border pt-4">
          <Link
            href={localizedPath(locale, "/billing/cancel")}
            className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Cancel subscription
          </Link>
          <p className="mt-1 px-3 text-xs text-muted-foreground">
            You keep access until the end of your billing period. Two clicks, no
            support email needed.
          </p>
        </div>
      )}

      {showUpgradeModal && (
        <UpgradeModal
          tiers={allTiers}
          currentTierId={subscription.tier.id}
          currentInterval={subscription.interval === "yearly" ? "yearly" : "monthly"}
          onClose={() => setShowUpgradeModal(false)}
          onChanged={() => {
            setShowUpgradeModal(false);
            setLoading(true);
            fetchSubscription();
          }}
        />
      )}
    </div>
  );
}

