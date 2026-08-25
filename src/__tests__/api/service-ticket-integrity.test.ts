import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  purchaseFindUnique: vi.fn(),
  ticketCreate: vi.fn(),
  ticketUpdate: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    purchase: { findUnique: mocks.purchaseFindUnique },
    serviceTicket: {
      create: mocks.ticketCreate,
      update: mocks.ticketUpdate,
    },
  },
}));

import { POST } from "@/app/api/services/tickets/route";

function request(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/services/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function purchase(overrides: Record<string, unknown> = {}) {
  return {
    id: "purchase_1",
    userId: "user_1",
    productId: "product_1",
    status: "completed",
    product: {
      id: "product_1",
      membershipRequired: false,
      deliveryChannel: "ticket",
    },
    ticket: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({ user: { id: "user_1" } });
  mocks.ticketCreate.mockResolvedValue({ id: "ticket_1", status: "pending" });
  mocks.ticketUpdate.mockResolvedValue({ id: "ticket_1", status: "pending" });
});

describe("service ticket workflow integrity", () => {
  it("rejects a ticket for a purchase that has not completed", async () => {
    mocks.purchaseFindUnique.mockResolvedValue(purchase({ status: "pending" }));

    const response = await POST(
      request({ purchaseId: "purchase_1", clientMessage: "My brief" }),
    );

    expect(response.status).toBe(409);
    expect(mocks.ticketCreate).not.toHaveBeenCalled();
    expect(mocks.ticketUpdate).not.toHaveBeenCalled();
  });

  it("uses the canonical delivery channel instead of membershipRequired", async () => {
    mocks.purchaseFindUnique.mockResolvedValue(
      purchase({
        product: {
          id: "product_1",
          membershipRequired: false,
          deliveryChannel: "discord",
        },
      }),
    );

    const response = await POST(
      request({ purchaseId: "purchase_1", clientMessage: "My brief" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.ticketCreate).toHaveBeenCalledWith({
      data: {
        userId: "user_1",
        productId: "product_1",
        purchaseId: "purchase_1",
        clientMessage: "My brief",
        status: "pending",
      },
    });
  });

  it("rejects a product without ticket or Discord delivery", async () => {
    mocks.purchaseFindUnique.mockResolvedValue(
      purchase({
        product: {
          id: "product_1",
          membershipRequired: true,
          deliveryChannel: "instant",
        },
      }),
    );

    const response = await POST(
      request({ purchaseId: "purchase_1", clientMessage: "My brief" }),
    );

    expect(response.status).toBe(400);
    expect(mocks.ticketCreate).not.toHaveBeenCalled();
  });

  it.each(["completed", "cancelled"])(
    "does not reopen or overwrite a %s ticket",
    async (status) => {
      mocks.purchaseFindUnique.mockResolvedValue(
        purchase({ ticket: { id: "ticket_1", status } }),
      );

      const response = await POST(
        request({ purchaseId: "purchase_1", clientMessage: "Overwrite" }),
      );

      expect(response.status).toBe(409);
      expect(mocks.ticketUpdate).not.toHaveBeenCalled();
    },
  );

  it("still allows an open ticket brief to be updated", async () => {
    mocks.purchaseFindUnique.mockResolvedValue(
      purchase({ ticket: { id: "ticket_1", status: "in_progress" } }),
    );

    const response = await POST(
      request({ purchaseId: "purchase_1", clientMessage: "Updated brief" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.ticketUpdate).toHaveBeenCalledWith({
      where: { id: "ticket_1" },
      data: { clientMessage: "Updated brief" },
    });
  });
});
