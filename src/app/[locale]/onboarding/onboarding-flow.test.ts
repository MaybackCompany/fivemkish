import { describe, expect, it, vi } from "vitest";
import {
  completeOnboarding,
  resolveInitialAudience,
  shouldWaitForProvisioning,
} from "./onboarding-flow";

const paths = [
  "server_owner",
  "developer",
  "tebex_seller",
  "existing_server",
] as const;

describe("onboarding handoff", () => {
  it.each(paths)("preselects saved audience path %s", (path) => {
    expect(resolveInitialAudience(path, "developer", "server_owner")).toEqual({
      value: path,
      persisted: true,
    });
  });

  it.each(paths)("uses safe query fallback %s when no audience is saved", (path) => {
    expect(resolveInitialAudience(null, null, path)).toEqual({
      value: path,
      persisted: false,
    });
  });

  it("prefers the trusted saved audience and rejects unknown query values", () => {
    expect(
      resolveInitialAudience("existing_server", "server_owner", "developer"),
    ).toEqual({ value: "existing_server", persisted: true });
    expect(resolveInitialAudience(null, null, "admin")).toEqual({
      value: null,
      persisted: false,
    });
  });

  it("resumes legacy saved learning paths before considering the query", () => {
    expect(resolveInitialAudience(null, "server_owner", "developer")).toEqual({
      value: "server_owner",
      persisted: true,
    });
  });

  it.each(["active", "trialing", "lifetime"])(
    "shows a retryable provisioning wait for a paid %s record without member access",
    (billingStatus) => {
      expect(shouldWaitForProvisioning(false, billingStatus)).toBe(true);
    },
  );

  it("does not claim provisioning for members, non-buyers, or past-due accounts", () => {
    expect(shouldWaitForProvisioning(true, "active")).toBe(false);
    expect(shouldWaitForProvisioning(false, null)).toBe(false);
    expect(shouldWaitForProvisioning(false, "past_due")).toBe(false);
  });

  it("only completes after a successful response", async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ onboardingCompletedAt: "2026-08-21" }), {
        status: 200,
      }),
    );
    await expect(completeOnboarding(request)).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith("/api/user/onboarding-complete", {
      method: "POST",
    });
  });

  it("keeps completion retryable after non-2xx or transport failure", async () => {
    await expect(
      completeOnboarding(
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Database unavailable" }), {
            status: 503,
          }),
        ),
      ),
    ).rejects.toThrow("Database unavailable");

    await expect(
      completeOnboarding(vi.fn().mockRejectedValue(new Error("offline"))),
    ).rejects.toThrow("offline");
  });
});
