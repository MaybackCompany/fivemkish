import { describe, expect, it } from "vitest";
import {
  MARKETING_EVENT_NAMES,
  normalizeMarketingProperties,
} from "@/lib/marketing-events";

describe("marketing event contract", () => {
  it("defines the seven canonical clean-launch events", () => {
    expect(MARKETING_EVENT_NAMES).toEqual([
      "view_offer",
      "select_plan",
      "begin_checkout",
      "purchase",
      "enterprise_apply",
      "lead_submit",
      "content_cta_click",
    ]);
  });

  it("keeps acquisition context and removes unnecessary PII or unbounded values", () => {
    expect(
      normalizeMarketingProperties("lead_submit", {
        source: "contact-form",
        audience_path: "server_owner",
        current_path: "/contact?utm_source=google",
        email: "person@example.com",
        name: "Private Person",
        message: "x".repeat(300),
        unsupported: "discard me",
      } as never),
    ).toEqual({
      source: "contact-form",
      audience_path: "server_owner",
      current_path: "/contact?utm_source=google",
    });
  });

  it("normalizes values without changing useful funnel joins", () => {
    expect(
      normalizeMarketingProperties("begin_checkout", {
        offer: "Membership",
        billing: "yearly",
        audience_path: "tebex_seller",
        source: "audience-tebex-seller",
        intake_id: "intake_123",
        seats: 2,
      }),
    ).toEqual({
      offer: "Membership",
      billing: "yearly",
      audience_path: "tebex_seller",
      source: "audience-tebex-seller",
      intake_id: "intake_123",
      seats: 2,
    });
  });
});
