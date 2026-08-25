import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  checkAuthRateLimit: vi.fn(),
  leadFindFirst: vi.fn(),
  leadCreate: vi.fn(),
  leadUpdate: vi.fn(),
  leadEmailCreate: vi.fn(),
  blogSettingsFindUnique: vi.fn(),
  notifyOwner: vi.fn(),
  sendCampaign: vi.fn(),
  sendLegacyEmail: vi.fn(),
}));

vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
}));
vi.mock("@/lib/db", () => ({
  db: {
    lead: {
      findFirst: mocks.leadFindFirst,
      create: mocks.leadCreate,
      update: mocks.leadUpdate,
    },
    leadEmail: { create: mocks.leadEmailCreate },
    blogSettings: { findUnique: mocks.blogSettingsFindUnique },
    personalizedRoadmap: { findUnique: vi.fn() },
  },
}));
vi.mock("@/lib/owner-alert", () => ({
  notifyOwner: mocks.notifyOwner,
}));
vi.mock("@/lib/email/index", () => ({
  EmailSender: { send: mocks.sendCampaign },
}));
vi.mock("@/lib/email", () => ({
  sendEmail: mocks.sendLegacyEmail,
}));

function request(
  body: unknown,
  analyticsConsent?: "accepted" | "rejected",
): NextRequest {
  return new Request("http://localhost:3000/api/leads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.20",
      ...(analyticsConsent
        ? { cookie: `analytics_consent=${analyticsConsent}` }
        : {}),
    },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

async function post(
  body: unknown,
  analyticsConsent?: "accepted" | "rejected",
) {
  const { POST } = await import("@/app/api/leads/route");
  return POST(request(body, analyticsConsent));
}

describe("POST /api/leads contact dispatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.leadCreate.mockResolvedValue({ id: "contact-route-1" });
    mocks.blogSettingsFindUnique.mockResolvedValue(null);
    mocks.notifyOwner.mockResolvedValue({ delivered: true });
    mocks.sendCampaign.mockResolvedValue({ success: true });
    mocks.sendLegacyEmail.mockResolvedValue({ success: true });
  });

  it("dispatches contact submissions through the isolated consent pipeline", async () => {
    const response = await post({
      email: "route@example.com",
      name: "Route Tester",
      message: "Please review this server.",
      source: "contact_form",
      leadMagnet: "public-contact-form",
      meta: {
        firstTouchSource: "discord",
        currentPath: "/en/contact",
        utmSource: "youtube",
        referrer: "https://youtube.com/watch?v=example",
        transactionalConsent: true,
        marketingConsent: false,
      },
    }, "accepted");

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      message: "Lead captured.",
    });
    expect(mocks.leadFindFirst).not.toHaveBeenCalled();
    expect(mocks.leadCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "route@example.com",
        source: "contact_form",
        leadMagnet: "public-contact-form",
        unsubscribedAt: expect.any(Date),
        metaJson: JSON.stringify({
          firstTouchSource: "discord",
          currentPath: "/en/contact",
          utmSource: "youtube",
          referrer: "https://youtube.com/watch?v=example",
          transactionalConsent: true,
          marketingConsent: false,
        }),
      }),
      select: { id: true },
    });
    expect(mocks.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ delivery: "channel", source: "contact_form" }),
    );
    expect(mocks.sendCampaign).toHaveBeenCalledWith(
      "contact.submissionReceived",
      { email: "route@example.com" },
      { name: "Route Tester" },
    );
    expect(mocks.sendLegacyEmail).not.toHaveBeenCalled();
  });

  it.each([undefined, "rejected"] as const)(
    "strips crafted attribution without accepted analytics consent (%s)",
    async (analyticsConsent) => {
      const response = await post(
        {
          email: "privacy@example.com",
          name: "Privacy Tester",
          source: "contact_form",
          meta: {
            projectType: "FiveM server",
            firstTouchSource: "crafted-google",
            firstTouchPath: "/crafted-landing",
            currentPath: "/contact?utm_source=crafted",
            referrer: "https://tracker.invalid/referrer",
            utmSource: "crafted",
            utmCampaign: "crafted-campaign",
            acquisitionSource: "crafted-source",
            transactionalConsent: false,
            marketingConsent: false,
          },
        },
        analyticsConsent,
      );

      expect(response.status).toBe(201);
      expect(mocks.leadCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metaJson: JSON.stringify({
            projectType: "FiveM server",
            transactionalConsent: false,
            marketingConsent: false,
          }),
        }),
        select: { id: true },
      });
      expect(mocks.notifyOwner).toHaveBeenCalledWith(
        expect.objectContaining({
          details: expect.objectContaining({
            "Project type": "FiveM server",
            "First-touch source": null,
            "Current path": null,
          }),
        }),
      );
    },
  );

  it.each([undefined, "rejected"] as const)(
    "strips attribution from non-contact lead metadata without consent (%s)",
    async (analyticsConsent) => {
      const response = await post(
        {
          email: "checkout-privacy@example.com",
          source: "checkout_lead",
          meta: {
            tier: "elite",
            acquisitionSource: "crafted-pricing-cta",
            utm_source: "crafted-google",
            first_touch_source: "crafted-referral",
          },
        },
        analyticsConsent,
      );

      expect(response.status).toBe(201);
      expect(mocks.leadCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metaJson: JSON.stringify({ tier: "elite", marketingConsent: false }),
        }),
      });
    },
  );

  it("keeps non-contact attribution after accepted analytics consent", async () => {
    const response = await post(
      {
        email: "checkout-consented@example.com",
        source: "checkout_lead",
        meta: {
          tier: "elite",
          acquisitionSource: "pricing-cta",
          utm_source: "google",
        },
      },
      "accepted",
    );

    expect(response.status).toBe(201);
    expect(mocks.leadCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metaJson: JSON.stringify({
          tier: "elite",
          acquisitionSource: "pricing-cta",
          utm_source: "google",
          marketingConsent: false,
        }),
      }),
    });
  });

  it("retains the shared IP rate limit before contact processing", async () => {
    mocks.checkAuthRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfter: 120,
    });

    const response = await post({
      email: "limited@example.com",
      source: "contact_form",
    });

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "Too many requests. Please try again later.",
      retryAfter: 120,
    });
    expect(mocks.checkAuthRateLimit).toHaveBeenCalledWith(
      "public_lead_submit",
      expect.stringMatching(/^[a-f0-9]{32}$/),
    );
    expect(mocks.leadCreate).not.toHaveBeenCalled();
    expect(mocks.notifyOwner).not.toHaveBeenCalled();
    expect(mocks.sendCampaign).not.toHaveBeenCalled();
  });

  it("fails closed when durable submission protection is unavailable", async () => {
    mocks.checkAuthRateLimit.mockResolvedValueOnce({
      allowed: false,
      unavailable: true,
      retryAfter: 60,
    });

    const response = await post({
      email: "unavailable@example.com",
      source: "contact_form",
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(mocks.leadCreate).not.toHaveBeenCalled();
  });

  it("rejects oversized JSON before persistence", async () => {
    const response = await post({
      email: "oversized@example.com",
      source: "contact_form",
      message: "x".repeat(33 * 1024),
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "Request body is too large.",
    });
    expect(mocks.leadCreate).not.toHaveBeenCalled();
  });

  it("silently accepts a contact honeypot at the public endpoint", async () => {
    const response = await post({
      email: "bot@example.com",
      source: "contact_form",
      companyWebsite: "https://spam.invalid",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      message: "Lead captured.",
    });
    expect(mocks.leadCreate).not.toHaveBeenCalled();
    expect(mocks.notifyOwner).not.toHaveBeenCalled();
    expect(mocks.sendCampaign).not.toHaveBeenCalled();
  });

  it("returns a generic error without exposing persistence details", async () => {
    mocks.leadCreate.mockRejectedValueOnce(
      new Error("database secret should stay server-side"),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await post({
      email: "failure@example.com",
      source: "contact_form",
    });

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({
      error: "An unexpected error occurred. Please try again.",
    });
    expect(JSON.stringify(body)).not.toContain("database secret");
    expect(mocks.notifyOwner).not.toHaveBeenCalled();
    expect(mocks.sendCampaign).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
