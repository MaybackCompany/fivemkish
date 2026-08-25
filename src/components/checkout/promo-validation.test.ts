import { describe, expect, it, vi } from "vitest";
import { validatePromoBeforePayment } from "./promo-validation";

describe("checkout promo preflight", () => {
  it("returns the server-verified first-invoice disclosure", async () => {
    const request = vi.fn().mockResolvedValue(
      Response.json({
        valid: true,
        code: "SCHOOL15",
        percentOff: 15,
        amountOff: null,
        firstInvoiceOnly: true,
        description: "15% off your first invoice",
      }),
    );

    const result = await validatePromoBeforePayment(
      { code: "SCHOOL15", tierSlug: "pro", billing: "yearly" },
      request,
    );

    expect(result).toEqual({
      ok: true,
      code: "SCHOOL15",
      percentOff: 15,
      amountOff: null,
      firstInvoiceOnly: true,
      description: "15% off your first invoice",
    });
  });

  it("surfaces campaign eligibility errors instead of applying locally", async () => {
    const request = vi.fn().mockResolvedValue(
      Response.json(
        { valid: false, error: "SCHOOL15 applies to monthly or annual billing only." },
        { status: 400 },
      ),
    );

    await expect(
      validatePromoBeforePayment(
        { code: "SCHOOL15", tierSlug: "pro", billing: "lifetime" },
        request,
      ),
    ).resolves.toEqual({
      ok: false,
      error: "SCHOOL15 applies to monthly or annual billing only.",
    });
  });

  it("fails visibly when preflight cannot reach the server", async () => {
    const request = vi.fn().mockRejectedValue(new Error("offline"));

    await expect(
      validatePromoBeforePayment(
        { code: "SCHOOL15", tierSlug: "elite", billing: "monthly" },
        request,
      ),
    ).resolves.toEqual({ ok: false, error: "Couldn't check that code right now." });
  });
});
