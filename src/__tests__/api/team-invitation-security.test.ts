import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    user: { findUnique: vi.fn() },
    subscription: { findFirst: vi.fn() },
    purchase: { findMany: vi.fn() },
    teamMembership: {
      count: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
    },
    seatInvitation: {
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };

  return {
    tx,
    transaction: vi.fn(),
    getSession: vi.fn(),
    sendEmail: vi.fn(),
    seatSummary: vi.fn(),
    seatBilling: vi.fn(),
    recomputeTeammateAccess: vi.fn(),
    logActivity: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({
  db: { ...mocks.tx, $transaction: mocks.transaction },
}));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/email", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/blog-public", () => ({
  siteUrl: () => "https://example.test",
}));
vi.mock("@/lib/team", () => ({
  SEAT_ROLES: [
    { id: "developer", label: "Developer" },
    { id: "manager", label: "Manager" },
  ],
  ACCESS_LEVELS: [
    { id: "full", label: "Full access" },
    { id: "viewer", label: "Viewer" },
  ],
  seatSummary: mocks.seatSummary,
  recomputeTeammateAccess: mocks.recomputeTeammateAccess,
}));
vi.mock("@/lib/seats", () => ({ seatBilling: mocks.seatBilling }));
vi.mock("@/lib/activity-log", () => ({ logActivity: mocks.logActivity }));

import { POST as acceptInvite } from "@/app/api/team/accept/route";
import { POST as createInvite } from "@/app/api/team/route";
import {
  DELETE as revokeInvite,
  POST as resendInvite,
} from "@/app/api/team/invite/[id]/route";

const ownerId = "owner_1";
const memberId = "member_1";
const inviteEmail = "invitee@example.test";

function invitation(overrides: Record<string, unknown> = {}) {
  return {
    id: "invite_1",
    ownerUserId: ownerId,
    email: inviteEmail,
    token: "token_1",
    seatRole: "developer",
    accessLevel: "full",
    status: "pending",
    expiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date(),
    acceptedAt: null,
    ...overrides,
  };
}

function jsonRequest(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(
    async (callback: (tx: typeof mocks.tx) => Promise<unknown>) =>
      callback(mocks.tx),
  );
  mocks.getSession.mockResolvedValue({
    user: { id: memberId, email: inviteEmail },
  });
  mocks.tx.$queryRaw.mockResolvedValue([{ id: ownerId }]);
  mocks.tx.user.findUnique.mockImplementation(
    async ({ where }: { where: { id?: string; email?: string } }) =>
      where.email
        ? null
        : {
            bonusSeats: 0,
            displayName: "Team Owner",
            email: "owner@example.test",
          },
  );
  mocks.tx.subscription.findFirst.mockImplementation(
    async ({ where }: { where: { status: { in: string[] } } }) =>
      where.status.in.includes("past_due")
        ? { tier: { slug: "builder" } }
        : { seats: 2 },
  );
  mocks.tx.purchase.findMany.mockResolvedValue([]);
  mocks.tx.teamMembership.count.mockResolvedValue(0);
  mocks.tx.teamMembership.findFirst.mockResolvedValue(null);
  mocks.tx.teamMembership.upsert.mockResolvedValue({ id: "membership_1" });
  mocks.tx.seatInvitation.count.mockResolvedValue(0);
  mocks.tx.seatInvitation.findUnique.mockResolvedValue(invitation());
  mocks.tx.seatInvitation.findFirst.mockResolvedValue(null);
  mocks.tx.seatInvitation.updateMany.mockResolvedValue({ count: 1 });
  mocks.tx.seatInvitation.create.mockResolvedValue(invitation());
  mocks.sendEmail.mockResolvedValue({ success: true });
  mocks.seatSummary.mockResolvedValue({
    purchased: 2,
    used: 0,
    pending: 1,
    available: 0,
    canInvite: false,
  });
  mocks.seatBilling.mockResolvedValue(null);
  mocks.recomputeTeammateAccess.mockResolvedValue(undefined);
  mocks.logActivity.mockResolvedValue(undefined);
});

describe("POST /api/team/accept", () => {
  it("locks the PostgreSQL User row with identifier-safe quoting", async () => {
    const response = await acceptInvite(
      jsonRequest("/api/team/accept", { token: "token_1" }),
    );

    expect(response.status).toBe(200);
    const sql = Array.from(
      mocks.tx.$queryRaw.mock.calls[0][0] as readonly string[],
    ).join("?");
    expect(sql).toContain('FROM "User"');
    expect(sql).not.toContain("`User`");
  });

  it("binds the token to the signed-in email", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "attacker_1", email: "attacker@example.test" },
    });

    const response = await acceptInvite(
      jsonRequest("/api/team/accept", { token: "token_1" }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "This invite was sent to a different email address.",
    });
    expect(mocks.tx.seatInvitation.updateMany).not.toHaveBeenCalled();
    expect(mocks.tx.teamMembership.upsert).not.toHaveBeenCalled();
  });

  it("treats a lost conditional token claim as an already-consumed invite", async () => {
    mocks.tx.seatInvitation.updateMany.mockResolvedValue({ count: 0 });

    const response = await acceptInvite(
      jsonRequest("/api/team/accept", { token: "token_1" }),
    );

    expect(response.status).toBe(410);
    expect(mocks.tx.seatInvitation.updateMany).toHaveBeenCalledWith({
      where: {
        id: "invite_1",
        status: "pending",
        expiresAt: { gte: expect.any(Date) },
      },
      data: { status: "accepted", acceptedAt: expect.any(Date) },
    });
    expect(mocks.tx.teamMembership.upsert).not.toHaveBeenCalled();
  });

  it("rejects a new member when the locked transaction sees no free seat", async () => {
    mocks.tx.teamMembership.count.mockResolvedValue(1);

    const response = await acceptInvite(
      jsonRequest("/api/team/accept", { token: "token_1" }),
    );

    expect(response.status).toBe(409);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.tx.seatInvitation.updateMany).not.toHaveBeenCalled();
    expect(mocks.tx.teamMembership.upsert).not.toHaveBeenCalled();
  });

  it("claims the token before committing the membership", async () => {
    const response = await acceptInvite(
      jsonRequest("/api/team/accept", { token: "token_1" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.tx.seatInvitation.updateMany).toHaveBeenCalledTimes(1);
    expect(mocks.tx.teamMembership.upsert).toHaveBeenCalledTimes(1);
    expect(
      mocks.tx.seatInvitation.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.tx.teamMembership.upsert.mock.invocationCallOrder[0]);
  });
});

describe("POST /api/team", () => {
  beforeEach(() => {
    mocks.getSession.mockResolvedValue({
      user: { id: ownerId, email: "owner@example.test" },
    });
  });

  it("reserves capacity inside the owner-locked transaction", async () => {
    mocks.tx.seatInvitation.count.mockResolvedValue(1);

    const response = await createInvite(
      jsonRequest("/api/team", {
        email: inviteEmail,
        seatRole: "developer",
        accessLevel: "full",
      }),
    );

    expect(response.status).toBe(403);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.tx.seatInvitation.create).not.toHaveBeenCalled();
  });

  it("escapes owner-controlled content in the initial invite HTML", async () => {
    mocks.tx.user.findUnique.mockImplementation(
      async ({ where }: { where: { id?: string; email?: string } }) =>
        where.email
          ? null
          : {
              bonusSeats: 0,
              displayName: '<img src=x onerror="alert(1)">',
              email: "owner@example.test",
            },
    );

    const response = await createInvite(
      jsonRequest("/api/team", {
        email: inviteEmail,
        seatRole: "developer",
        accessLevel: "full",
      }),
    );

    expect(response.status).toBe(201);
    const html = mocks.sendEmail.mock.calls[0][2] as string;
    expect(html).not.toContain("<img");
    expect(html).toContain(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
  });
});

describe("POST /api/team/invite/[id]", () => {
  it("escapes stored and owner-controlled content in resend HTML", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: ownerId, email: "owner@example.test" },
    });
    mocks.tx.seatInvitation.findFirst.mockResolvedValue(
      invitation({ seatRole: "<svg/onload=alert(1)>" }),
    );
    mocks.tx.user.findUnique.mockResolvedValue({
      displayName: "Owner & <script>alert(1)</script>",
      email: "owner@example.test",
    });

    const response = await resendInvite(
      new NextRequest("http://localhost/api/team/invite/invite_1", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "invite_1" }) },
    );

    expect(response.status).toBe(200);
    const html = mocks.sendEmail.mock.calls[0][2] as string;
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<svg");
    expect(html).toContain("Owner &amp; &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;svg/onload=alert(1)&gt;");
  });
});

describe("DELETE /api/team/invite/[id]", () => {
  it("does not overwrite an invite consumed while cancellation was racing", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: ownerId, email: "owner@example.test" },
    });
    mocks.tx.seatInvitation.updateMany.mockResolvedValue({ count: 0 });

    const response = await revokeInvite(
      new NextRequest("http://localhost/api/team/invite/invite_1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "invite_1" }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.tx.seatInvitation.updateMany).toHaveBeenCalledWith({
      where: {
        id: "invite_1",
        ownerUserId: ownerId,
        status: "pending",
      },
      data: { status: "revoked" },
    });
  });
});
