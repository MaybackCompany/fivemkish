import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EnterprisePersistenceInput } from "@/lib/enterprise/persistence";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  leadFindFirst: vi.fn(),
  leadCreate: vi.fn(),
  leadUpdate: vi.fn(),
  applicationCreate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { $transaction: mocks.transaction },
}));

const baseInput: EnterprisePersistenceInput = {
  submission: {
    applicationKind: "enterprise",
    serviceSlug: null,
    name: "Alex",
    email: "alex@example.com",
    phone: null,
    discordUsername: "alex_dev",
    projectDescription: "Build a complete roleplay server",
    goals: "Launch a stable beta",
    scope: "full_custom_server",
    projectStage: "planning",
    language: "English",
    timezone: "Europe/Madrid",
    availability: "Weekdays",
    teamSize: "2_5",
    timeline: "within_30_days",
    budget: "6000_plus",
    budgetRange: "€6,000+",
    budgetMinimumMinor: 600_000,
    budgetMaximumMinor: null,
    startWindow: "within_30_days",
    preferredContact: "discord",
    contactConsent: true,
    marketingConsent: false,
  },
  submittedVia: "canonical",
  qualification: {
    status: "qualified",
    rule: "full_custom_server:meets_floor",
    minimumBudgetMinor: 300_000,
  },
  leadSource: "enterprise_apply",
  ownerDelivery: "both",
  attribution: {
    firstTouch: { source: "youtube" },
    currentTouch: { source: "discord", path: "/apply" },
    referralCode: "Partner_42",
  },
};

describe("Enterprise persistence and Lead linkage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(async (callback) =>
      callback({
        lead: {
          findFirst: mocks.leadFindFirst,
          create: mocks.leadCreate,
          update: mocks.leadUpdate,
        },
        enterpriseApplication: { create: mocks.applicationCreate },
      }),
    );
    mocks.leadFindFirst.mockResolvedValue(null);
    mocks.leadCreate.mockResolvedValue({ id: "lead-new" });
    mocks.applicationCreate.mockResolvedValue({ id: "application-1" });
  });

  it("persists and links every application while suppressing nurture without consent", async () => {
    const { persistEnterpriseApplication } = await import(
      "@/lib/enterprise/persistence"
    );

    const result = await persistEnterpriseApplication(baseInput);

    expect(result).toEqual({ id: "application-1", leadId: "lead-new" });
    expect(mocks.leadCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "alex@example.com",
        source: "enterprise_apply",
        unsubscribedAt: expect.any(Date),
      }),
      select: { id: true },
    });
    expect(mocks.applicationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        leadId: "lead-new",
        source: "enterprise_apply",
        qualificationStatus: "qualified",
        qualificationRule: "full_custom_server:meets_floor",
        budgetMinimumMinor: 600_000,
        budgetMaximumMinor: null,
        submittedVia: "canonical",
        referralCode: "Partner_42",
      }),
      select: { id: true },
    });
    const data = mocks.applicationCreate.mock.calls[0]?.[0]?.data;
    expect(data).not.toHaveProperty("status", "qualified");
  });

  it("creates a nurture-eligible Lead only with explicit marketing consent", async () => {
    const { persistEnterpriseApplication } = await import(
      "@/lib/enterprise/persistence"
    );
    const input: EnterprisePersistenceInput = {
      ...baseInput,
      submission: { ...baseInput.submission, marketingConsent: true },
      qualification: {
        status: "not_qualified",
        rule: "full_custom_server:below_floor",
        minimumBudgetMinor: 300_000,
      },
      leadSource: "enterprise_unqualified",
      ownerDelivery: "channel",
    };

    const result = await persistEnterpriseApplication(input);

    expect(result).toEqual({ id: "application-1", leadId: "lead-new" });
    expect(mocks.leadCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "alex@example.com",
        source: "enterprise_unqualified",
        leadMagnet: "enterprise_application",
        unsubscribedAt: null,
      }),
      select: { id: true },
    });
    expect(mocks.applicationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ leadId: "lead-new" }),
      }),
    );
  });

  it("links an existing Lead without rewriting its original source", async () => {
    mocks.leadFindFirst.mockResolvedValue({ id: "lead-existing" });
    const { persistEnterpriseApplication } = await import(
      "@/lib/enterprise/persistence"
    );

    const result = await persistEnterpriseApplication(baseInput);

    expect(result.leadId).toBe("lead-existing");
    expect(mocks.leadCreate).not.toHaveBeenCalled();
    expect(mocks.leadUpdate).not.toHaveBeenCalled();
    expect(mocks.applicationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ leadId: "lead-existing" }),
      }),
    );
  });
});
