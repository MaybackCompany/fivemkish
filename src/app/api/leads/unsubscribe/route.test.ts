import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  lead: { updateMany: vi.fn() },
};

vi.mock("@/lib/db", () => ({ db: mockDb }));

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.lead.updateMany.mockResolvedValue({ count: 1 });
});

describe("lead unsubscribe endpoint", () => {
  it("does not mutate when an email scanner opens the GET link", async () => {
    const { GET } = await import("@/app/api/leads/unsubscribe/route");
    const request = new Request(
      "https://fivemcoach.com/api/leads/unsubscribe?token=lead_token_fixed_123456",
    ) as unknown as NextRequest;

    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Confirm below");
    expect(mockDb.lead.updateMany).not.toHaveBeenCalled();
  });

  it("suppresses the lead only after explicit confirmation", async () => {
    const { POST } = await import("@/app/api/leads/unsubscribe/route");
    const request = new Request("https://fivemcoach.com/api/leads/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "token=lead_token_fixed_123456",
    }) as unknown as NextRequest;

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mockDb.lead.updateMany).toHaveBeenCalledWith({
      where: { unsubscribeToken: "lead_token_fixed_123456" },
      data: { unsubscribedAt: expect.any(Date) },
    });
    expect(await response.text()).toContain("You are unsubscribed");
  });
});
