import { describe, expect, it } from "vitest";
import {
  enterpriseRateLimitKey,
  readEnterpriseRequestContext,
} from "@/lib/enterprise/request-context";
import { encodeFirstTouch } from "@/lib/attribution";

function cookieValue(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
}

describe("Enterprise request attribution", () => {
  it("allowlists and bounds first/current touch plus the referral cookie", () => {
    const firstTouch = cookieValue({
      source: `youtube\u0000${"x".repeat(200)}`,
      medium: "video",
      campaign: "enterprise-launch",
      path: "/plans/enterprise",
      ts: "2026-08-15T12:00:00.000Z",
      outcome: "qualified",
      secret: "do-not-store",
    });
    const request = new Request("https://fivemcoach.com/api/enterprise/apply", {
      headers: {
        cookie: `analytics_consent=accepted; qu_ft=${firstTouch}; qu_ref=Partner_Code-42`,
        referer:
          "https://fivemcoach.com/apply?utm_source=discord&utm_medium=community&utm_campaign=enterprise",
        "x-forwarded-for": "203.0.113.20, 10.0.0.2",
      },
    });

    const context = readEnterpriseRequestContext(request);

    expect(context.attribution.firstTouch).toEqual({
      source: expect.stringMatching(/^youtube/),
      medium: "video",
      campaign: "enterprise-launch",
      ts: "2026-08-15T12:00:00.000Z",
      path: "/plans/enterprise",
    });
    expect(context.attribution.firstTouch?.source?.length ?? 0).toBeLessThanOrEqual(120);
    expect(context.attribution.currentTouch).toEqual(
      expect.objectContaining({
        source: "discord",
        medium: "community",
        campaign: "enterprise",
        path: "/apply",
      }),
    );
    expect(context.attribution.referralCode).toBe("Partner_Code-42");
    expect(JSON.stringify(context)).not.toContain("do-not-store");
    expect(JSON.stringify(context)).not.toContain("qualified");
  });

  it("drops malformed cookies and hashes the client key", () => {
    const request = new Request("https://fivemcoach.com/api/enterprise/apply", {
      headers: {
        cookie: "analytics_consent=accepted; qu_ft=%7Bbroken; qu_ref=<script>",
        "x-forwarded-for": "203.0.113.20, 10.0.0.2",
      },
    });

    expect(readEnterpriseRequestContext(request).attribution).toEqual({
      firstTouch: null,
      currentTouch: null,
      referralCode: null,
    });
    expect(enterpriseRateLimitKey(request)).toMatch(/^[a-f0-9]{32}$/);
    expect(enterpriseRateLimitKey(request)).not.toContain("203.0.113.20");
  });

  it("omits all marketing attribution without explicit analytics consent", () => {
    const request = new Request(
      "https://fivemcoach.com/api/services/apply",
      {
        headers: {
          cookie: `qu_ft=${encodeFirstTouch({ source: "discord" })}; qu_ref=Partner_Code-42`,
          referer: "https://fivemcoach.com/apply?utm_source=google",
        },
      },
    );

    expect(readEnterpriseRequestContext(request).attribution).toEqual({
      firstTouch: null,
      currentTouch: null,
      referralCode: null,
    });
  });
});
