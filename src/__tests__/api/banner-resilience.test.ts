import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    siteBanner: { findFirst },
  },
}));

vi.mock("@/lib/stripe", () => ({
  getStripeInstance: vi.fn(),
}));

describe("GET /api/banner", () => {
  beforeEach(() => findFirst.mockReset());

  it("returns a safe empty response when the database rejects asynchronously", async () => {
    findFirst.mockRejectedValueOnce(new Error("database unavailable"));
    const { GET } = await import("@/app/api/banner/route");
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ banner: null });
  });

  it("returns a safe empty response when delegate access throws synchronously", async () => {
    vi.resetModules();
    vi.doMock("@/lib/db", () => ({
      db: new Proxy({}, { get: () => { throw new Error("missing client delegate"); } }),
    }));
    vi.doMock("@/lib/stripe", () => ({ getStripeInstance: vi.fn() }));
    const { GET } = await import("@/app/api/banner/route");
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ banner: null });
  });
});
