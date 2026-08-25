import { describe, expect, it } from "vitest";
import { parseEnterpriseSubmission } from "@/lib/enterprise/validation";

describe("Enterprise submission validation", () => {
  it("normalizes the canonical form and discards client-provided outcomes", () => {
    const result = parseEnterpriseSubmission(
      {
        name: "  Alex Rivera  ",
        email: " ALEX@example.com ",
        discordUsername: " alex_dev ",
        projectDescription: "  Build a roleplay server economy.  ",
        goals: "Launch a stable beta",
        scope: "full_build",
        stage: "planning",
        timeline: "2 weeks",
        budgetRange: "$5k-10k",
        teamSize: "2-5",
        preferredContact: "discord",
        contactConsent: true,
        marketingConsent: false,
        status: "qualified",
        outcome: "qualified",
        qualificationStatus: "qualified",
      },
      "canonical",
    );

    expect(result).toEqual({
      ok: true,
      spam: false,
      data: expect.objectContaining({
        name: "Alex Rivera",
        email: "alex@example.com",
        projectDescription: "Build a roleplay server economy.",
        scope: "full_custom_server",
        budget: "legacy_5k_10k",
        budgetRange: "€5,000–€10,000",
        budgetMinimumMinor: 500_000,
        budgetMaximumMinor: 1_000_000,
        startWindow: "within_30_days",
        preferredContact: "discord",
        contactConsent: true,
        marketingConsent: false,
      }),
    });

    if (result.ok && !result.spam) {
      expect(result.data).not.toHaveProperty("status");
      expect(result.data).not.toHaveProperty("outcome");
      expect(result.data).not.toHaveProperty("qualificationStatus");
    }
  });

  it("keeps the legacy intake compatible while assigning unknown qualification inputs", () => {
    const result = parseEnterpriseSubmission(
      {
        email: "owner@example.com",
        discordUsername: "serverowner",
        goals: "Improve retention",
        projectDescription: "Review and rebuild core systems",
        language: "English",
        timezone: "Europe/Madrid",
        availability: "Weekdays",
        teamSize: "solo",
      },
      "legacy",
    );

    expect(result).toEqual({
      ok: true,
      spam: false,
      data: expect.objectContaining({
        name: "serverowner",
        budget: "unknown",
        startWindow: "unknown",
      }),
    });
  });

  it("rejects malformed and oversized fields instead of truncating required input", () => {
    expect(
      parseEnterpriseSubmission(
        {
          name: "Alex",
          email: "not-an-email",
          projectDescription: "A valid project description",
        },
        "canonical",
      ),
    ).toEqual({ ok: false, error: "Please enter a valid email address." });

    expect(
      parseEnterpriseSubmission(
        {
          name: "Alex",
          email: "alex@example.com",
          projectDescription: "x".repeat(4001),
        },
        "canonical",
      ),
    ).toEqual({ ok: false, error: "Project description is too long." });
  });

  it("marks a filled honeypot without retaining its value", () => {
    const result = parseEnterpriseSubmission(
      {
        name: "Bot",
        email: "bot@example.com",
        projectDescription: "Automated submission",
        website: "https://spam.invalid",
      },
      "canonical",
    );

    expect(result).toEqual({ ok: true, spam: true });
  });

  it("rejects unknown service slugs at the server boundary", () => {
    const result = parseEnterpriseSubmission(
      {
        name: "Alex",
        email: "alex@example.com",
        serviceSlug: "client-invented-discount-service",
        projectDescription: "Try to bypass the service registry",
        goals: "Buy an unknown service",
        projectStage: "planning",
        budgetRange: "6000_plus",
        startWindow: "within_30_days",
        contactConsent: true,
      },
      "canonical",
      "service",
    );

    expect(result).toEqual({ ok: false, error: "Please select a valid service." });
  });

  it("validates a multi-service project against the canonical registry", () => {
    const result = parseEnterpriseSubmission(
      {
        name: "Alex",
        email: "alex@example.com",
        serviceSlug: "server-audit,website-basic",
        projectDescription: "Audit the current server and build its public website.",
        goals: "Launch with a reviewed technical base and clear website",
        projectStage: "planning",
        teamSize: "solo",
        budgetRange: "500_1199",
        startWindow: "within_30_days",
        preferredContact: "email",
        contactConsent: true,
      },
      "canonical",
      "service",
    );

    expect(result).toEqual({
      ok: true,
      spam: false,
      data: expect.objectContaining({
        serviceSlug: "server-audit,website-basic",
        applicationKind: "service",
        scope: "scoped_fix",
      }),
    });
  });
});
