import { beforeEach, describe, expect, it, vi } from "vitest";

const { update, findUnique } = vi.hoisted(() => ({
  update: vi.fn(),
  findUnique: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: { user: { update, findUnique } } }));
vi.mock("@/lib/permissions", () => ({
  getSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("notification settings marketing consent", () => {
  it("returns marketing consent independently of transactional email opt-out", async () => {
    findUnique.mockResolvedValue({
      email: "user@example.com",
      displayName: "User",
      emailOptOut: false,
      marketingConsent: false,
    });
    const { GET } = await import("./route");
    const response = await GET();
    expect(await response.json()).toMatchObject({
      emailOptOut: false,
      marketingConsent: false,
    });
  });

  it("does not infer marketing consent when saving unrelated email settings", async () => {
    update.mockResolvedValue({
      email: "user@example.com",
      emailOptOut: false,
      marketingConsent: false,
    });
    const { PUT } = await import("./route");
    const response = await PUT(new Request("http://localhost/api/settings/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", emailOptOut: false }),
    }) as never);
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: { email: "user@example.com", emailOptOut: false },
    }));
  });

  it.each([true, false])("persists explicit marketingConsent=%s", async (marketingConsent) => {
    update.mockResolvedValue({
      email: "user@example.com",
      emailOptOut: false,
      marketingConsent,
    });
    const { PUT } = await import("./route");
    await PUT(new Request("http://localhost/api/settings/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketingConsent }),
    }) as never);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: { marketingConsent },
    }));
  });
});
