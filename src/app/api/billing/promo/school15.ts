export const SCHOOL15_CODE = "SCHOOL15";
export const SCHOOL15_PERCENT_OFF = 15;

const SCHOOL15_TIERS = new Set(["pro", "elite"]);
const SCHOOL15_BILLING = new Set(["monthly", "yearly"]);

interface CouponSnapshot {
  valid: boolean;
  percentOff: number | null;
  duration: string | null;
}

interface CampaignInput {
  code: string;
  tierSlug?: string | null;
  billing?: string | null;
  coupon: CouponSnapshot;
}

export type CampaignValidation =
  | {
      ok: true;
      campaign: "school15" | null;
      firstInvoiceOnly: boolean;
    }
  | {
      ok: false;
      status: 400 | 503;
      detail:
        | "school15_tier_ineligible"
        | "school15_billing_ineligible"
        | "school15_stripe_misconfigured";
      error: string;
    };

export function isSchool15Code(code: string): boolean {
  return code.trim().toUpperCase() === SCHOOL15_CODE;
}

/**
 * Application-owned campaign guard. Stripe remains the source of truth for
 * whether the PromotionCode is active, but neither a client query parameter nor
 * a broadly configured coupon may expand SCHOOL15 beyond the approved offer.
 */
export function validatePromotionCampaign({
  code,
  tierSlug,
  billing,
  coupon,
}: CampaignInput): CampaignValidation {
  if (!isSchool15Code(code)) {
    return { ok: true, campaign: null, firstInvoiceOnly: false };
  }

  if (!tierSlug || !SCHOOL15_TIERS.has(tierSlug)) {
    return {
      ok: false,
      status: 400,
      detail: "school15_tier_ineligible",
      error: "SCHOOL15 is only available for Membership or VIP.",
    };
  }

  if (!billing || !SCHOOL15_BILLING.has(billing)) {
    return {
      ok: false,
      status: 400,
      detail: "school15_billing_ineligible",
      error: "SCHOOL15 applies to monthly or annual billing only.",
    };
  }

  if (
    !coupon.valid ||
    coupon.percentOff !== SCHOOL15_PERCENT_OFF ||
    coupon.duration !== "once"
  ) {
    return {
      ok: false,
      status: 503,
      detail: "school15_stripe_misconfigured",
      error: "SCHOOL15 is temporarily unavailable. Please try again later.",
    };
  }

  return { ok: true, campaign: "school15", firstInvoiceOnly: true };
}
