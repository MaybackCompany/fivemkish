import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { verifyEnterpriseApplicationForCheckout } from "./enterprise-application-validation";

describe("Enterprise checkout preflight", () => {
  it("fails closed when the application is not approved", async () => {
    const request = vi.fn().mockResolvedValue(
      Response.json(
        { detail: "enterprise_application_not_approved" },
        { status: 403 },
      ),
    );

    await expect(
      verifyEnterpriseApplicationForCheckout(
        { intakeId: "application-1", email: "buyer@example.test" },
        request,
      ),
    ).resolves.toBe(false);
  });

  it("accepts only the matching server-verified application id", async () => {
    const request = vi.fn().mockResolvedValue(
      Response.json({ approved: true, intakeId: "application-1" }),
    );

    await expect(
      verifyEnterpriseApplicationForCheckout(
        { intakeId: "application-1", email: "buyer@example.test" },
        request,
      ),
    ).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith(
      "/api/billing/enterprise-intake",
      expect.objectContaining({ method: "PUT" }),
    );
  });

  it("does not call the server without an application id", async () => {
    const request = vi.fn();

    await expect(
      verifyEnterpriseApplicationForCheckout(
        { intakeId: null, email: "buyer@example.test" },
        request,
      ),
    ).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it("gates the payment step on this server verification", () => {
    const client = readFileSync(
      "src/app/[locale]/checkout/CheckoutClient.tsx",
      "utf8",
    );

    expect(client).toContain("verifyEnterpriseApplicationForCheckout({");
    expect(client).toMatch(/if \(approved\) \{\s*setStep\(3\);/);
    expect(client).toContain("router.replace(enterpriseApplyHref");
    expect(client).toContain('oauthQuery.set("intakeId", intakeId)');
    expect(client).not.toContain("continue to payment even if intake save fails");
    expect(client).not.toContain("handleIntakeSubmit");
  });
});
