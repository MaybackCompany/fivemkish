"use client";

import { useEffect, useState } from "react";
import {
  AnnualConversionBanner,
  isAnnualConversionDismissed,
} from "@/components/billing/AnnualConversionBanner";
import {
  LifetimeUpsellBanner,
  isLifetimeUpsellDismissed,
} from "@/components/billing/LifetimeUpsellBanner";
import { isPastDueBannerDismissed } from "@/components/billing/PastDueBanner";
import {
  TierUpgradeBanner,
  isTierUpgradeDismissed,
} from "@/components/billing/TierUpgradeBanner";
import {
  UpgradePrompt,
  isUpgradePromptExhausted,
} from "@/components/billing/UpgradePrompt";
import {
  MilestoneUpsell,
  isMilestoneUpsellDismissed,
} from "@/components/dashboard/MilestoneUpsell";

/**
 * Single-slot priority arbiter for every billing banner. Renders ONLY the
 * highest-priority eligible banner:
 *
 *   PastDue > TierUpgrade > AnnualConversion > LifetimeUpsell
 *           > MilestoneUpsell > UpgradePrompt
 *
 * PastDueBanner itself stays mounted globally in [locale]/layout.tsx (it is
 * the sticky top-of-app alert). When past-due is eligible, this slot renders
 * nothing so the global banner is the only billing message on screen.
 * Each banner keeps its own dismiss/TTL logic; the arbiter reuses the same
 * storage keys via the exported helpers.
 */

export interface BannerSlotContext {
  currentStep: number;
  permissionLevel: number;
  currentTierSlug: string;
  memberDays: number;
  milestonesCompleted: number;
}

interface BillingBannerSlotProps {
  /** Dashboard-only data for the prop-driven banners. Omit on the billing hub. */
  context?: BannerSlotContext;
}

type ActiveBanner =
  | "suppressed-by-past-due"
  | "tier-upgrade"
  | "annual"
  | "lifetime"
  | "milestone"
  | "upgrade-prompt"
  | "none";

interface EligibilityFlags {
  pastDue: boolean;
  tierUpgrade: boolean;
  annual: boolean;
  lifetime: boolean;
}

async function fetchShowFlag(url: string, key: string): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const data: unknown = await res.json();
    if (typeof data !== "object" || data === null) return false;
    return (data as Record<string, unknown>)[key] === true;
  } catch {
    return false;
  }
}

function resolveBanner(
  flags: EligibilityFlags,
  context: BannerSlotContext | undefined,
): ActiveBanner {
  if (flags.pastDue && !isPastDueBannerDismissed()) {
    return "suppressed-by-past-due";
  }
  if (flags.tierUpgrade && !isTierUpgradeDismissed()) return "tier-upgrade";
  if (flags.annual && !isAnnualConversionDismissed()) return "annual";
  if (flags.lifetime && !isLifetimeUpsellDismissed()) return "lifetime";

  if (context) {
    const milestoneEligible =
      context.currentStep >= 3 &&
      context.permissionLevel < 3 &&
      !isMilestoneUpsellDismissed();
    if (milestoneEligible) return "milestone";

    const upgradePromptEligible =
      context.currentTierSlug === "pro" &&
      context.permissionLevel >= 2 &&
      context.permissionLevel < 5 &&
      (context.memberDays >= 30 || context.milestonesCompleted >= 3) &&
      !isUpgradePromptExhausted();
    if (upgradePromptEligible) return "upgrade-prompt";
  }

  return "none";
}

export function BillingBannerSlot({ context }: BillingBannerSlotProps) {
  const [active, setActive] = useState<ActiveBanner | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function resolve() {
      const [pastDue, tierUpgrade, annual, lifetime] = await Promise.all([
        fetchShowFlag("/api/me/billing-alert", "pastDue"),
        fetchShowFlag("/api/me/tier-upgrade-cta", "show"),
        fetchShowFlag("/api/me/conversion-cta", "show"),
        fetchShowFlag("/api/me/lifetime-cta", "show"),
      ]);
      if (cancelled) return;
      setActive(resolveBanner({ pastDue, tierUpgrade, annual, lifetime }, context));
    }

    resolve();
    return () => {
      cancelled = true;
    };
    // Context values are stable for a mounted dashboard; re-arbitrate on change.
  }, [context]);

  if (!active || active === "none" || active === "suppressed-by-past-due") {
    return null;
  }

  switch (active) {
    case "tier-upgrade":
      return <TierUpgradeBanner />;
    case "annual":
      return <AnnualConversionBanner />;
    case "lifetime":
      return <LifetimeUpsellBanner />;
    case "milestone":
      return context ? (
        <div className="mb-6">
          <MilestoneUpsell
            currentStep={context.currentStep}
            permissionLevel={context.permissionLevel}
          />
        </div>
      ) : null;
    case "upgrade-prompt":
      return context ? (
        <div className="mb-6">
          <UpgradePrompt
            currentTierSlug={context.currentTierSlug}
            memberDays={context.memberDays}
            milestonesCompleted={context.milestonesCompleted}
          />
        </div>
      ) : null;
    default:
      return null;
  }
}

