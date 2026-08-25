import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitEnterpriseApplication } from "@/lib/enterprise/service";
import type { EnterpriseServiceDependencies } from "@/lib/enterprise/service";

const context = {
  attribution: {
    firstTouch: { source: "youtube", campaign: "enterprise" },
    currentTouch: { source: "discord", path: "/apply" },
    referralCode: "Partner_42",
  },
};

describe("Enterprise application service", () => {
  let dependencies: EnterpriseServiceDependencies;

  beforeEach(() => {
    dependencies = {
      persist: vi.fn().mockResolvedValue({ id: "application-1", leadId: "lead-1" }),
      notify: vi.fn().mockResolvedValue({ delivered: true }),
      sendCampaign: vi.fn().mockResolvedValue({ success: true }),
    };
  });

  it("computes a qualified outcome on the server and escalates to both owner channels", async () => {
    const result = await submitEnterpriseApplication(
      {
        name: "Alex",
        email: "alex@example.com",
        projectDescription: "Build a complete roleplay server",
        goals: "Launch a stable roleplay server",
        scope: "full_custom_server",
        projectStage: "planning",
        budgetRange: "$10k+",
        startWindow: "within_30_days",
        contactConsent: true,
        marketingConsent: true,
        status: "not_qualified",
        outcome: "not_qualified",
        source: "enterprise_unqualified",
        leadId: "client-chosen-lead",
        referralCode: "Client_Override",
        attribution: { secret: "client-attribution" },
      },
      "canonical",
      context,
      dependencies,
    );

    expect(result).toEqual({
      ok: true,
      spam: false,
      id: "application-1",
      leadId: "lead-1",
      status: "qualified",
    });
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        submittedVia: "canonical",
        qualification: {
          status: "qualified",
          rule: "full_custom_server:meets_floor",
          minimumBudgetMinor: 300_000,
        },
        leadSource: "enterprise_apply",
        ownerDelivery: "both",
        attribution: context.attribution,
      }),
    );
    expect(dependencies.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "enterprise_apply",
        intent: "high",
        delivery: "both",
      }),
    );
    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "enterprise.qualified",
      { email: "alex@example.com" },
      { name: "Alex" },
    );
  });

  it("uses the unqualified source and channel-only owner delivery", async () => {
    const result = await submitEnterpriseApplication(
      {
        name: "Alex",
        email: "alex@example.com",
        projectDescription: "Small configuration request",
        goals: "Fix a small configuration issue",
        scope: "scoped_fix",
        projectStage: "planning",
        budgetRange: "under_500",
        startWindow: "within_30_days",
        contactConsent: true,
      },
      "canonical",
      context,
      dependencies,
    );

    expect(result).toEqual(expect.objectContaining({ status: "not_qualified" }));
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        leadSource: "enterprise_unqualified",
        ownerDelivery: "channel",
      }),
    );
    expect(dependencies.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "enterprise_unqualified",
        intent: "low",
        delivery: "channel",
      }),
    );
  });

  it("sends a private operational copy when the owner inbox is configured", async () => {
    dependencies.ownerInboxEmail = () => "owner@example.com";

    await submitEnterpriseApplication(
      {
        name: "Morgan",
        email: "morgan@example.com",
        projectDescription: "Rebuild a live FiveM server",
        goals: "Stabilize and relaunch",
        scope: "server_setup",
        projectStage: "building",
        budgetRange: "1500_2999",
        startWindow: "within_30_days",
        contactConsent: true,
      },
      "canonical",
      context,
      dependencies,
    );

    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "internal.leadAlert",
      { email: "owner@example.com" },
      expect.objectContaining({
        kind: "enterprise",
        name: "Morgan",
        email: "morgan@example.com",
        source: "enterprise_apply",
        status: "qualified",
      }),
    );
  });

  it("keeps legacy submissions in review and delegates through the same persistence path", async () => {
    const result = await submitEnterpriseApplication(
      {
        email: "legacy@example.com",
        goals: "Improve server retention",
        projectDescription: "Review the current server",
        language: "English",
      },
      "legacy",
      context,
      dependencies,
    );

    expect(result).toEqual(expect.objectContaining({ status: "review" }));
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({ submittedVia: "legacy" }),
    );
  });

  it("silently accepts honeypot submissions without persistence or delivery", async () => {
    const result = await submitEnterpriseApplication(
      {
        name: "Bot",
        email: "bot@example.com",
        projectDescription: "Spam",
        website: "https://spam.invalid",
      },
      "canonical",
      context,
      dependencies,
    );

    expect(result).toEqual({ ok: true, spam: true, id: null, status: "review" });
    expect(dependencies.persist).not.toHaveBeenCalled();
    expect(dependencies.notify).not.toHaveBeenCalled();
    expect(dependencies.sendCampaign).not.toHaveBeenCalled();
  });

  it("returns bounded validation failures before any side effect", async () => {
    const result = await submitEnterpriseApplication(
      { name: "Alex", email: "invalid", projectDescription: "Project" },
      "canonical",
      context,
      dependencies,
    );

    expect(result).toEqual({
      ok: false,
      error: "Please enter a valid email address.",
    });
    expect(dependencies.persist).not.toHaveBeenCalled();
  });

  it("qualifies a selected service against its server-owned price floor", async () => {
    const result = await submitEnterpriseApplication(
      {
        name: "Taylor",
        email: "taylor@example.com",
        serviceSlug: "website-basic",
        projectDescription: "Create a clear website for a live server",
        goals: "Launch the site",
        projectStage: "planning",
        budgetRange: "500_1199",
        startWindow: "within_30_days",
        contactConsent: true,
      },
      "canonical",
      context,
      dependencies,
      "service",
    );

    expect(result).toEqual(expect.objectContaining({ status: "qualified" }));
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        leadSource: "service_apply",
        qualification: expect.objectContaining({ minimumBudgetMinor: 29_999 }),
        submission: expect.objectContaining({
          applicationKind: "service",
          serviceSlug: "website-basic",
          scope: "scoped_fix",
        }),
      }),
    );
    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "service.qualified",
      { email: "taylor@example.com" },
      { name: "Taylor", service: "Website Basic" },
    );
  });

  it("qualifies a service bundle against the combined server-owned floor", async () => {
    const result = await submitEnterpriseApplication(
      {
        name: "Taylor",
        email: "taylor@example.com",
        serviceSlug: "server-build-base,website-basic",
        projectDescription: "Launch a server and its public website",
        goals: "Prepare both deliverables for launch",
        projectStage: "planning",
        budgetRange: "1200_1499",
        startWindow: "within_30_days",
        contactConsent: true,
      },
      "canonical",
      context,
      dependencies,
      "service",
    );

    expect(result).toEqual(expect.objectContaining({ status: "qualified" }));
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        leadSource: "service_apply",
        qualification: expect.objectContaining({ minimumBudgetMinor: 88_999 }),
        submission: expect.objectContaining({
          applicationKind: "service",
          serviceSlug: "server-build-base,website-basic",
          scope: "server_setup",
        }),
      }),
    );
    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "service.qualified",
      { email: "taylor@example.com" },
      { name: "Taylor", service: "Launch-Ready Server, Website Basic" },
    );
  });
});
