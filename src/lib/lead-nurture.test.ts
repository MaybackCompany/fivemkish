import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = {
  abandonedCart: { findFirst: vi.fn() },
  user: { updateMany: vi.fn() },
  lead: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  leadEmail: { create: vi.fn(), findUnique: vi.fn() },
};
const mockSendEmail = vi.hoisted(() => vi.fn());
const mockLock = vi.hoisted(() => vi.fn(async (_key: string, work: () => Promise<unknown>) => work()));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/email", () => ({ sendEmail: mockSendEmail }));
vi.mock("@/lib/postgres-advisory-lock", () => ({ withPostgresAdvisoryTransactionLock: mockLock }));

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.lead.findMany.mockResolvedValue([]);
  mockDb.abandonedCart.findFirst.mockResolvedValue(null);
  mockDb.lead.findUnique.mockResolvedValue(null);
  mockSendEmail.mockResolvedValue({ success: true });
  mockDb.leadEmail.create.mockResolvedValue({ id: "sent" });
  mockDb.leadEmail.findUnique.mockResolvedValue(null);
});

describe("lead nurture suppression", () => {
  it("converts every matching lead after verified registration or purchase", async () => {
    const { convertLeadByEmail } = await import("@/lib/lead-nurture");
    await convertLeadByEmail("  Buyer@Example.COM ");
    expect(mockDb.lead.updateMany).toHaveBeenCalledWith({
      where: { email: "buyer@example.com", convertedToUser: false },
      data: { convertedToUser: true, convertedAt: expect.any(Date) },
    });
  });

  it("promotes explicit lead/cart consent without overriding a user opt-out", async () => {
    mockDb.abandonedCart.findFirst.mockResolvedValue({ id: "cart" });
    const { convertLeadByEmail } = await import("@/lib/lead-nurture");
    await convertLeadByEmail("buyer@example.com");
    expect(mockDb.user.updateMany).toHaveBeenCalledWith({
      where: { email: "buyer@example.com", emailOptOut: false },
      data: { marketingConsent: true },
    });
  });

  it("excludes converted and unsubscribed leads in the database query", async () => {
    const { processLeadNurture } = await import("@/lib/lead-nurture");

    await processLeadNurture();

    expect(mockDb.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          convertedToUser: false,
          unsubscribedAt: null,
          source: {
            in: [
              "exit_intent",
              "time_popup",
              "quiz",
              "audit",
              "lead_magnet",
              "intake",
            ],
          },
        },
      }),
    );
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it("sends nurture only when every source has explicit stored marketing consent", async () => {
    const sources = [
      "exit_intent",
      "time_popup",
      "quiz",
      "audit",
      "lead_magnet",
      "intake",
    ];
    const leads = sources.flatMap((source) =>
      [undefined, false, true].map((marketingConsent, index) => ({
        id: `${source}-${index}`,
        email: `${source}-${index}@example.com`,
        source,
        createdAt: new Date(),
        unsubscribeToken: `${source}-${index}-token`,
        metaJson:
          marketingConsent === undefined
            ? "{}"
            : JSON.stringify({ marketingConsent }),
        emails: [],
      })),
    );
    mockDb.lead.findMany.mockResolvedValue(leads);
    mockDb.lead.findUnique.mockImplementation(({ where }: { where: { id: string } }) => {
      const lead = leads.find((candidate) => candidate.id === where.id);
      return Promise.resolve(
        lead ? { unsubscribedAt: null, metaJson: lead.metaJson } : null,
      );
    });

    const { processLeadNurture } = await import("@/lib/lead-nurture");
    const result = await processLeadNurture();

    expect(result.emailsSent).toBe(sources.length);
    expect(mockSendEmail).toHaveBeenCalledTimes(sources.length);
    expect(mockDb.leadEmail.create).toHaveBeenCalledTimes(sources.length);
  });

  it("rechecks marketing consent immediately before delivery", async () => {
    mockDb.lead.findMany.mockResolvedValue([
      {
        id: "revoked",
        email: "revoked@example.com",
        source: "quiz",
        createdAt: new Date(),
        unsubscribeToken: "revoked-token",
        metaJson: JSON.stringify({ marketingConsent: true }),
        emails: [],
      },
    ]);
    mockDb.lead.findUnique.mockResolvedValue({
      unsubscribedAt: null,
      metaJson: JSON.stringify({ marketingConsent: false }),
    });

    const { processLeadNurture } = await import("@/lib/lead-nurture");
    await processLeadNurture();

    expect(mockSendEmail).not.toHaveBeenCalled();
    expect(mockDb.leadEmail.create).not.toHaveBeenCalled();
  });

  it("writes the sent marker only after delivery succeeds and retries failures", async () => {
    const lead = {
      id: "retry", email: "retry@example.com", source: "quiz", createdAt: new Date(),
      unsubscribeToken: "retry-token", metaJson: JSON.stringify({ marketingConsent: true }), emails: [],
    };
    mockDb.lead.findMany.mockResolvedValue([lead]);
    mockDb.lead.findUnique.mockResolvedValue({ unsubscribedAt: null, metaJson: lead.metaJson, convertedToUser: false });
    mockSendEmail.mockResolvedValueOnce({ success: false, error: "timeout" });

    const { processLeadNurture } = await import("@/lib/lead-nurture");
    const first = await processLeadNurture();
    expect(first.emailsSent).toBe(0);
    expect(mockDb.leadEmail.create).not.toHaveBeenCalled();

    mockSendEmail.mockResolvedValueOnce({ success: true });
    const second = await processLeadNurture();
    expect(second.emailsSent).toBe(1);
    expect(mockDb.leadEmail.create).toHaveBeenCalledOnce();
    expect(mockLock).toHaveBeenCalled();
  });
});
