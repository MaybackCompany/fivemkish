import { isAudiencePath, type AudiencePath } from "@/lib/audience-path";
import type { PublicPlanId } from "@/lib/offer-pages";

type PaidPlanId = Exclude<PublicPlanId, "enterprise">;
export type PublicBillingCadence = "monthly" | "yearly";

const CHECKOUT_TIERS: Record<PaidPlanId, "pro" | "elite"> = {
  membership: "pro",
  vip: "elite",
};

function attributionSource(value: string | null | undefined): string {
  return value && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value) ? value : "direct";
}

export function resolveCheckoutAudience(value: unknown): AudiencePath {
  if (isAudiencePath(value)) return value;
  if (value === "entrepreneur") return "tebex_seller";
  return "server_owner";
}

/**
 * `checkup` is functional journey context: success/onboarding use it to keep
 * the recommendation coherent even when optional analytics are declined.
 * Marketing/referral sources remain behind analytics consent elsewhere.
 */
export function resolveCheckoutJourneySource(value: unknown): "checkup" | null {
  return value === "checkup" ? "checkup" : null;
}

export function planCheckoutHref(
  planId: PaidPlanId,
  billing: PublicBillingCadence,
  audience: AudiencePath,
  source?: string | null,
): string {
  const params = new URLSearchParams({
    tier: CHECKOUT_TIERS[planId],
    billing,
    path: audience,
    source: attributionSource(source),
  });
  return `/checkout?${params.toString()}`;
}

export function enterpriseApplicationHref(
  audience: AudiencePath,
  source?: string | null,
): string {
  const params = new URLSearchParams({
    offer: "enterprise",
    path: audience,
    source: attributionSource(source),
  });
  return `/apply?${params.toString()}`;
}
