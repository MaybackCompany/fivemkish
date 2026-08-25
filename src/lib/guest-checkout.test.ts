import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, mockIssueAuthToken, mockSendGuestWelcomeEmail } = vi.hoisted(() => ({
  mockDb: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    emailLog: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
  mockIssueAuthToken: vi.fn(),
  mockSendGuestWelcomeEmail: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/auth-tokens", () => ({ issueAuthToken: mockIssueAuthToken }));
vi.mock("@/lib/auth-emails", () => ({ sendGuestWelcomeEmail: mockSendGuestWelcomeEmail }));

import {
  ensureGuestUser,
  isReusableGuestCandidate,
  sendGuestSetPasswordAfterPurchase,
} from "@/lib/guest-checkout";

function candidate(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    passwordHash: null,
    disabledAt: null,
    discordId: null,
    role: "member",
    permissionLevel: 0,
    isLifetime: false,
    _count: {
      accounts: 0,
      sessions: 0,
      purchases: 0,
      subscriptions: 0,
    },
    ...overrides,
  };
}

describe("guest checkout identity isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.emailLog.findUnique.mockResolvedValue(null);
    mockDb.emailLog.create.mockResolvedValue({});
    mockIssueAuthToken.mockResolvedValue("reset-token");
    mockSendGuestWelcomeEmail.mockResolvedValue({ success: true });
  });

  it("reuses only an untouched abandoned guest shell", async () => {
    mockDb.user.findUnique.mockResolvedValue(candidate());

    await expect(ensureGuestUser("guest@example.com")).resolves.toEqual({
      ok: true,
      userId: "user-1",
      created: false,
    });
  });

  it("creates an unverified shell until the buyer proves inbox ownership", async () => {
    mockDb.user.findUnique.mockResolvedValue(null);
    mockDb.user.create.mockResolvedValue({ id: "guest-new" });

    await expect(ensureGuestUser("new@example.com")).resolves.toEqual({
      ok: true,
      userId: "guest-new",
      created: true,
    });

    const createData = mockDb.user.create.mock.calls[0]?.[0].data;
    expect(createData).toMatchObject({ email: "new@example.com" });
    expect(createData).not.toHaveProperty("emailVerified");
    expect(createData).not.toHaveProperty("emailVerifiedAt");
  });

  it("rejects a passwordless OAuth account", async () => {
    mockDb.user.findUnique.mockResolvedValue(
      candidate({ _count: { accounts: 1, sessions: 0, purchases: 0, subscriptions: 0 } }),
    );

    await expect(ensureGuestUser("owner@example.com")).resolves.toEqual({
      ok: false,
      reason: "account_exists",
    });
  });

  it("rejects passwordless accounts with Discord identity or privileges", () => {
    expect(isReusableGuestCandidate(candidate({ discordId: "discord-1" }))).toBe(false);
    expect(isReusableGuestCandidate(candidate({ role: "admin" }))).toBe(false);
    expect(isReusableGuestCandidate(candidate({ permissionLevel: 5 }))).toBe(false);
  });

  it("rejects passwordless accounts that already hold sessions or billing value", () => {
    expect(
      isReusableGuestCandidate(
        candidate({ _count: { accounts: 0, sessions: 1, purchases: 0, subscriptions: 0 } }),
      ),
    ).toBe(false);
    expect(
      isReusableGuestCandidate(
        candidate({ _count: { accounts: 0, sessions: 0, purchases: 1, subscriptions: 0 } }),
      ),
    ).toBe(false);
    expect(
      isReusableGuestCandidate(
        candidate({ _count: { accounts: 0, sessions: 0, purchases: 0, subscriptions: 1 } }),
      ),
    ).toBe(false);
  });

  it("sends and deduplicates account setup only after a paid fulfillment signal", async () => {
    mockDb.user.findUnique.mockResolvedValue({
      email: "paid@example.com",
      passwordHash: null,
      disabledAt: null,
    });

    await sendGuestSetPasswordAfterPurchase("guest-paid", "en", "https://fivemcoach.com");

    expect(mockIssueAuthToken).toHaveBeenCalledWith("paid@example.com", "password_reset");
    expect(mockSendGuestWelcomeEmail).toHaveBeenCalledWith(
      "paid@example.com",
      "reset-token",
      "en",
      "https://fivemcoach.com",
    );
    expect(mockDb.emailLog.create).toHaveBeenCalledWith({
      data: { userId: "guest-paid", template: "guest_set_password_after_purchase" },
    });

    vi.clearAllMocks();
    mockDb.emailLog.findUnique.mockResolvedValue({ id: "sent" });
    await sendGuestSetPasswordAfterPurchase("guest-paid", "en", "https://fivemcoach.com");
    expect(mockIssueAuthToken).not.toHaveBeenCalled();
    expect(mockSendGuestWelcomeEmail).not.toHaveBeenCalled();
  });
});
