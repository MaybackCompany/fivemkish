import { describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@/lib/email/campaigns";

const ENTERPRISE_CAMPAIGNS = [
  "enterprise.qualified",
  "enterprise.review",
  "enterprise.notQualified",
] as const;
const CONTACT_CAMPAIGN = "contact.submissionReceived";
const INTERNAL_CAMPAIGN = "internal.leadAlert";
const SERVICE_CAMPAIGNS = [
  "service.qualified",
  "service.review",
  "service.notQualified",
] as const;

describe("Enterprise and Contact transactional campaigns", () => {
  it("registers each acknowledgement and internal alert as transactional", () => {
    for (const id of [
      ...ENTERPRISE_CAMPAIGNS,
      ...SERVICE_CAMPAIGNS,
      CONTACT_CAMPAIGN,
      INTERNAL_CAMPAIGN,
    ]) {
      const campaign = CAMPAIGNS[id];
      expect(campaign, `missing ${id}`).toBeDefined();
      expect(campaign.category).toBe("transactional");
      expect(campaign.messageClass).toBe("transactional");
      expect(campaign.dedup).toBeNull();
    }
  });

  it("escapes service application data in every outcome", () => {
    for (const id of SERVICE_CAMPAIGNS) {
      const html = CAMPAIGNS[id].render({
        name: "<Applicant>",
        service: "<script>bad()</script>",
      });
      expect(html).toContain("&lt;Applicant&gt;");
      expect(html).toContain("&lt;script&gt;bad()&lt;/script&gt;");
      expect(html).not.toContain("<script>bad()</script>");
    }
  });

  it("renders safe, truthful Enterprise next steps for every outcome", () => {
    for (const id of ENTERPRISE_CAMPAIGNS) {
      const campaign = CAMPAIGNS[id];
      const html = campaign.render({ name: "<script>alert(1)</script>" });

      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).not.toContain("<script>alert(1)</script>");
      expect(html).not.toMatch(/unsubscribe|marketing preferences/i);
    }
  });

  it("renders a bounded Contact acknowledgement without marketing language", () => {
    const campaign = CAMPAIGNS[CONTACT_CAMPAIGN];
    const html = campaign.render({ name: "A&B <Owner>" });

    expect(campaign.subject({ name: "A&B <Owner>" })).toBe(
      "We received your message",
    );
    expect(html).toContain("A&amp;B &lt;Owner&gt;");
    expect(html).not.toMatch(/unsubscribe|newsletter|promotion/i);
  });

  it("escapes applicant data in the private owner alert", () => {
    const campaign = CAMPAIGNS[INTERNAL_CAMPAIGN];
    const html = campaign.render({
      kind: "enterprise",
      name: "<Owner>",
      email: "owner+lead@example.com",
      source: "enterprise_apply",
      status: "qualified",
      summary: "Project: <script>alert(1)</script>",
    });

    expect(html).toContain("&lt;Owner&gt;");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });
});
