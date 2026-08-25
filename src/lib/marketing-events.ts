import type { AudiencePath } from "@/lib/audience-path";

export const MARKETING_EVENT_NAMES = [
  "view_offer",
  "select_plan",
  "begin_checkout",
  "purchase",
  "enterprise_apply",
  "lead_submit",
  "content_cta_click",
] as const;

export type MarketingEventName = (typeof MARKETING_EVENT_NAMES)[number];
type Scalar = string | number | boolean | null | undefined;

interface AcquisitionContext {
  source?: string;
  audience_path?: AudiencePath;
  hub?: string;
  cluster?: string;
  current_path?: string;
  first_touch_source?: string;
}

export interface MarketingEventPropertiesMap {
  view_offer: AcquisitionContext & {
    offer: "Membership" | "VIP" | "Enterprise";
    surface: string;
  };
  select_plan: AcquisitionContext & {
    offer: "Membership" | "VIP" | "Enterprise";
    billing?: "monthly" | "yearly" | "custom";
    cta_placement: string;
  };
  begin_checkout: AcquisitionContext & {
    offer?: "Membership" | "VIP" | "Enterprise";
    tier?: string;
    billing?: "monthly" | "yearly";
    intake_id?: string | null;
    product?: string | null;
    seats?: number;
    legs?: number;
    has_membership?: boolean;
  };
  purchase: AcquisitionContext & {
    offer?: "Membership" | "VIP" | "Enterprise";
    purchase_type?: string | null;
    tier?: string | null;
    billing?: string | null;
    product?: string | null;
    purchase_id?: string | null;
  };
  enterprise_apply: AcquisitionContext & {
    qualification_status: "qualified" | "review" | "not_qualified";
  };
  lead_submit: AcquisitionContext & {
    form: string;
  };
  content_cta_click: AcquisitionContext & {
    destination: string;
    placement: string;
  };
}

export type MarketingEventProperties<E extends MarketingEventName> =
  MarketingEventPropertiesMap[E];

const ALLOWED_KEYS: Record<MarketingEventName, readonly string[]> = {
  view_offer: ["offer", "surface", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  select_plan: ["offer", "billing", "cta_placement", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  begin_checkout: ["offer", "tier", "billing", "intake_id", "product", "seats", "legs", "has_membership", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  purchase: ["offer", "purchase_type", "tier", "billing", "product", "purchase_id", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  enterprise_apply: ["qualification_status", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  lead_submit: ["form", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
  content_cta_click: ["destination", "placement", "source", "audience_path", "hub", "cluster", "current_path", "first_touch_source"],
};

const MAX_PROPERTY_LENGTH = 160;

function normalizeScalar(value: Scalar): string | number | boolean | null | undefined {
  if (typeof value !== "string") return value;
  const clean = value.replace(/[\x00-\x1f\x7f]/g, "").trim();
  return clean ? clean.slice(0, MAX_PROPERTY_LENGTH) : undefined;
}

/** Keep the launch funnel useful without forwarding form text or identity. */
export function normalizeMarketingProperties<E extends MarketingEventName>(
  event: E,
  properties: MarketingEventProperties<E>,
): Record<string, string | number | boolean | null> {
  const source = properties as Record<string, Scalar>;
  const normalized: Record<string, string | number | boolean | null> = {};
  for (const key of ALLOWED_KEYS[event]) {
    const value = normalizeScalar(source[key]);
    if (value !== undefined) normalized[key] = value;
  }
  return normalized;
}
