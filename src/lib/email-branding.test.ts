import { describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@/lib/email/campaigns";
import { brandHeaderHtml, emailHead } from "@/lib/email/theme";
import { getLeadEmailTemplate } from "@/lib/lead-emails";
import { mistakesReportEmail } from "@/lib/mistakes-email";
import { serverCostReportEmail } from "@/lib/server-cost-email";

describe("email brand and compliance contract", () => {
  it("classifies every registered campaign without changing campaign ids", () => {
    expect(Object.keys(CAMPAIGNS)).toHaveLength(56);
    expect(CAMPAIGNS).toHaveProperty("service.qualified");
    expect(CAMPAIGNS).toHaveProperty("service.review");
    expect(CAMPAIGNS).toHaveProperty("service.notQualified");
    for (const [id, campaign] of Object.entries(CAMPAIGNS)) {
      expect(campaign.id).toBe(id);
      expect(["transactional", "lifecycle", "marketing"]).toContain(
        campaign.messageClass,
      );
    }
  });

  it("uses approved wordmarks, useful alt text, mobile rules, and dark mode", () => {
    const header = brandHeaderHtml("https://fivemcoach.com/");
    const head = emailHead();

    expect(header).toContain("/brand/fivemcoach/wordmark-light.svg");
    expect(header).toContain("/brand/fivemcoach/wordmark-dark.svg");
    expect(header).toContain('alt="FiveMCoach"');
    expect(head).toContain("max-width: 600px");
    expect(head).toContain("prefers-color-scheme: dark");
  });

  it("keeps lead templates off retired and nonexistent web destinations", () => {
    const unsubscribeUrl =
      "https://fivemcoach.com/api/leads/unsubscribe?token=lead_token_fixed_123456";
    const rendered = [
      getLeadEmailTemplate("lead_magnet", undefined, unsubscribeUrl).html,
      getLeadEmailTemplate("value_day1", undefined, unsubscribeUrl).html,
      getLeadEmailTemplate("social_proof_day3", undefined, unsubscribeUrl).html,
      getLeadEmailTemplate("offer_day5", undefined, unsubscribeUrl).html,
      getLeadEmailTemplate("last_chance_day7", undefined, unsubscribeUrl).html,
      mistakesReportEmail([], unsubscribeUrl).html,
      serverCostReportEmail([], unsubscribeUrl).html,
    ].join("\n");

    expect(rendered).not.toContain("/about");
    expect(rendered).not.toContain("/pricing");
    expect(rendered).not.toContain('href="https://fivemcoach.com/unsubscribe"');
    expect(rendered).not.toContain("FiveM Coach by Quasar");
    expect(rendered).not.toContain("mailto:hello@quasaruniversity.com");
    expect(rendered).toContain(unsubscribeUrl);
    expect(rendered).toContain("Unsubscribe from marketing emails");
  });
});
