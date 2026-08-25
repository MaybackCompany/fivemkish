import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { product: { findMany: mocks.findMany } },
}));

import { GET } from "@/app/api/billing/products/route";

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: "product_1",
    slug: "server-audit",
    title: "Guaranteed 100 players",
    description: "Fabricated result in 48 hours",
    outcomePromise: "Guaranteed growth",
    price: 7_999,
    type: "service",
    stripePriceId: "price_1",
    deliveryType: "manual",
    coverImage: null,
    pathTag: "server_owner",
    accessGrantsJson: "[]",
    membershipRequired: false,
    ...overrides,
  };
}

describe("public product money presentation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns only approved rows with canonical copy from the billing catalog API", async () => {
    mocks.findMany.mockResolvedValue([
      product(),
      product({ id: "legacy", slug: "legacy-upsell", membershipRequired: false }),
      product({ id: "ambiguous", membershipRequired: undefined }),
    ]);

    const response = await GET();
    const body = await response.json();

    expect(body).toEqual([
      expect.objectContaining({
        id: "product_1",
        slug: "server-audit",
        title: "FiveM Server X-Ray",
        description:
          "A written technical audit covering performance, resource layout, configuration, and security.",
        outcomePromise: "A prioritized written action plan with rough effort estimates.",
      }),
    ]);
    expect(JSON.stringify(body)).not.toMatch(/guaranteed 100|fabricated|guaranteed growth|legacy-upsell/i);
  });
});
