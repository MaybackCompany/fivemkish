import type {
  ActivitySummary,
  Cadence,
  EntitlementTier,
  ModuleAccess,
  ModuleKey,
  ModuleState,
} from "./types";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

/**
 * The dashboard's read-only view of the live entitlement contract.
 *
 * Source of truth is the resolver, surfaced on /api/user/activity
 * (ActivitySummary). The dashboard NEVER re-derives access — it projects what
 * the server already resolved (access = MAX(Discord, payment), payment floor,
 * Discord expiry/refund revoke, admin overlay). This file only adapts that
 * payload into the few flags the UI renders, and provides a safe default for
 * the brief window before `activity` has loaded.
 */
export interface EntitlementView {
  /** Live `Tier · Cadence` label, e.g. "Elite · Yearly" / "Free · locked". */
  planLabel: string;
  tier: EntitlementTier;
  cadence: Cadence | null;
  isAdmin: boolean;
  isMember: boolean;
  /** 1:1-coaching-only viewer (events + booking, no classroom). */
  is1to1Only: boolean;
  /** The 9-module access record, projected straight from the resolver. */
  modules: ModuleAccess;
}

/** Everything locked, admin hidden — the safe pre-load default (mirrors `none`). */
const LOCKED_DEFAULT: ModuleAccess = {
  library: "locked",
  tools: "locked",
  videos: "locked",
  events: "locked",
  booking: "locked",
  community: "unlocked",
  store: "unlocked",
  admin: "hidden",
};

/**
 * Adapt the live ActivitySummary into the dashboard entitlement view. When
 * `activity` is null (loader failed or first paint not ready) we fall back to a
 * fully-locked, non-admin view so nothing privileged ever flashes.
 */
export function entitlementViewFromActivity(
  activity: ActivitySummary | null,
): EntitlementView {
  if (!activity) {
    return {
      planLabel: "Free · locked",
      tier: "none",
      cadence: null,
      isAdmin: false,
      isMember: false,
      is1to1Only: false,
      modules: LOCKED_DEFAULT,
    };
  }

  return {
    planLabel: publicOfferLabelForLegacyPlanLabel(activity.planLabel),
    tier: activity.tier,
    cadence: activity.cadence,
    isAdmin: activity.isAdmin,
    isMember: activity.isMember,
    is1to1Only: activity.tier === "oneToOne",
    modules: activity.modules ?? LOCKED_DEFAULT,
  };
}

/**
 * Upsell variant for a LOCKED module, per decision 4:
 *  - 'discount' (15% off Starterkit/memberships) for no-membership + 1:1-only
 *  - 'upgrade'  (pay only the difference to the next tier) for existing members
 */
export function upsellVariant(view: EntitlementView): "discount" | "upgrade" {
  return view.isMember ? "upgrade" : "discount";
}

/** The next tier up the ladder, for the 'upgrade' upsell copy. null at the top. */
const NEXT_TIER_LABEL: Partial<Record<EntitlementTier, string>> = {
  basic: "Membership",
  builder: "VIP",
  elite: "Enterprise",
};

export function nextTierLabel(tier: EntitlementTier): string | undefined {
  return NEXT_TIER_LABEL[tier];
}

/** True when a module should render at all (hidden = admin-only, never teased). */
export function isModuleVisible(state: ModuleState): boolean {
  return state !== "hidden";
}

export type { ModuleKey };
