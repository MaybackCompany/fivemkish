import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  user: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
};

vi.mock("@/lib/db", () => ({ db: mockDb }));

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.user.findUnique.mockResolvedValue({ unsubscribeToken: "token-1" });
  mockDb.user.updateMany.mockResolvedValue({ count: 1 });
});

describe("user unsubscribe endpoint", () => {
  it("does not mutate when an email scanner opens the GET link", async () => {
    const { GET } = await import("@/app/api/user/unsubscribe/route");
    const request = new Request(
      "https://fivemcoach.com/api/user/unsubscribe?userId=user-1&token=token-1",
    ) as unknown as NextRequest;

    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Confirm below");
    expect(mockDb.user.updateMany).not.toHaveBeenCalled();
  });

  it("opts the user out only after an explicit POST", async () => {
    const { POST } = await import("@/app/api/user/unsubscribe/route");
    const request = new Request("https://fivemcoach.com/api/user/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "userId=user-1&token=token-1",
    }) as unknown as NextRequest;

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mockDb.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user-1", unsubscribeToken: "token-1" },
      data: { emailOptOut: true },
    });
    expect(await response.text()).toContain("You are unsubscribed");
  });
});
