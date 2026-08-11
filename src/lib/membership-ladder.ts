// Membership recommendation ladder — pure function, no React/DB imports so it
// stays unit-testable. Input mirrors resolveBillingTier's shape (src/lib/
// billing-tier.ts) plus a separate enterprise-ownership flag, since Enterprise
// is sold as one-time packages (enterprise-hours.ts) and does not necessarily
// show up as a SubscriptionTier row. Matrix locked in DECISIONS.md
// "Marketplace (2026-07-10 evening grill)".

export interface MembershipStatus {
  /** SubscriptionTier.slug of the caller's live tier, or null if none. */
  tierSlug: string | null;
  /** Billing cadence of the live tier; null when there is no live tier. */
  cadence: "monthly" | "quarterly" | "yearly" | "lifetime" | null;
  /** True when the live tier was granted via a lifetime purchase. */
  isLifetime: boolean;
  /** True when the caller owns any Enterprise package (Base/Branded/Custom). */
  ownsEnterprise: boolean;
  /**
   * Caller's canonical effective access level (0-5, mirrors ACCESS_LEVEL in
   * src/lib/access-control.ts — a server-only module this file intentionally
   * does not import, so the plain number is passed in instead). Only
   * consulted when `tierSlug` is null: admins, lifetime-elite buyers, and
   * Discord-role-synced members can have no Subscription/Purchase row (so
   * `tierSlug` resolves null) while already sitting at Builder+ access — the
   * "no live tier" branch below must never recommend a plan at or below this
   * level (never-recommend-lower lock, docs/DECISIONS.md). Omit/undefined
   * preserves the old "genuine non-member" behavior (full ladder).
   */
  accessLevel?: number;
}

/** Effective access level each recommendation key represents; mirrors ACCESS_LEVEL. */
const KEY_LEVEL: Readonly<Record<string, number>> = {
  "builder-monthly": 2,
  "builder-lifetime": 2,
  elite: 3,
  "elite-yearly": 3,
  "elite-lifetime": 3,
  enterprise: 5,
};

export interface MembershipRecommendation {
  key: string;
  reason: string;
}

const REASONS: Record<string, string> = {
  "builder-monthly": "Start building with a plan you can cancel anytime",
  "builder-lifetime": "Pay once instead of continuing monthly",
  elite: "Add private operator guidance and reviews",
  "elite-yearly": "Lock in a year of operator guidance at a lower rate",
  "elite-lifetime": "Pay once for operator guidance, forever",
  enterprise: "Move from guidance to complete execution",
};

function toRecommendations(keys: string[]): MembershipRecommendation[] {
  return keys.map((key) => ({ key, reason: REASONS[key] }));
}

/**
 * Recommended next memberships for the caller's current status. Exactly
 * implements the owner matrix:
 *   none              -> builder-monthly, builder-lifetime, elite, elite-lifetime, enterprise
 *   builder+monthly    -> builder-lifetime, elite, elite-lifetime, enterprise
 *   builder+yearly      -> builder-lifetime, elite-yearly, elite-lifetime, enterprise
 *   builder+lifetime    -> elite, elite-lifetime, enterprise
 *   elite+monthly/yearly -> elite-lifetime, enterprise
 *   elite+lifetime       -> enterprise
 *   enterprise-owner      -> (empty)
 * Builder+quarterly is not called out separately by the owner matrix; it is
 * treated the same as builder+monthly (a recurring, non-annual cadence).
 * Elite+quarterly is likewise folded into the elite+monthly/yearly bucket
 * (both cadences resolve to the same recommendation set).
 */
export function recommendedMemberships(current: MembershipStatus): MembershipRecommendation[] {
  if (current.ownsEnterprise) return [];

  if (current.tierSlug === "builder") {
    if (current.isLifetime) return toRecommendations(["elite", "elite-lifetime", "enterprise"]);
    if (current.cadence === "yearly") {
      return toRecommendations(["builder-lifetime", "elite-yearly", "elite-lifetime", "enterprise"]);
    }
    return toRecommendations(["builder-lifetime", "elite", "elite-lifetime", "enterprise"]);
  }

  if (current.tierSlug === "elite") {
    if (current.isLifetime) return toRecommendations(["enterprise"]);
    return toRecommendations(["elite-lifetime", "enterprise"]);
  }

  // No live tier (tierSlug null or an unrecognized/lower tier). A genuine
  // non-member (accessLevel < 2, or unset) sees the full ladder. A privileged
  // caller whose tierSlug happens to be null (admin / lifetime-elite /
  // role-synced member, accessLevel >= 2) must only be offered plans STRICTLY
  // ABOVE their current access — otherwise a Builder-equivalent viewer gets
  // told to "Start Builder" (never-recommend-lower lock).
  const full = toRecommendations(["builder-monthly", "builder-lifetime", "elite", "elite-lifetime", "enterprise"]);
  if (current.accessLevel == null || current.accessLevel < 2) return full;
  return full.filter((r) => (KEY_LEVEL[r.key] ?? 0) > current.accessLevel!);
}

