import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleEnterprisePost } from "@/lib/enterprise/http";
import type { EnterpriseHttpDependencies } from "@/lib/enterprise/http";

function request(body: string, headers: Record<string, string> = {}): Request {
  return new Request("https://fivemcoach.com/api/enterprise/apply", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

describe("Enterprise HTTP boundary", () => {
  let dependencies: EnterpriseHttpDependencies;

  beforeEach(() => {
    dependencies = {
      rateLimit: vi.fn().mockResolvedValue({ allowed: true }),
      submit: vi.fn().mockResolvedValue({
        ok: true,
        spam: false,
        id: "application-1",
        leadId: null,
        status: "review",
      }),
    };
  });

  it("rejects an oversized body before submission", async () => {
    const response = await handleEnterprisePost(
      request(JSON.stringify({ projectDescription: "x".repeat(33 * 1024) })),
      "canonical",
      dependencies,
    );

    expect(response.status).toBe(413);
    expect(dependencies.submit).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON and validation failures", async () => {
    const malformed = await handleEnterprisePost(
      request("{broken"),
      "canonical",
      dependencies,
    );
    expect(malformed.status).toBe(400);

    vi.mocked(dependencies.submit).mockResolvedValueOnce({
      ok: false,
      error: "Please enter a valid email address.",
    });
    const invalid = await handleEnterprisePost(
      request(JSON.stringify({ email: "invalid" })),
      "canonical",
      dependencies,
    );
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toEqual({
      error: "Please enter a valid email address.",
    });
  });

  it("shares a fail-closed rate-limit boundary", async () => {
    vi.mocked(dependencies.rateLimit).mockResolvedValueOnce({
      allowed: false,
      retryAfter: 90,
    });
    const limited = await handleEnterprisePost(
      request("{}"),
      "canonical",
      dependencies,
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("90");
    expect(dependencies.submit).not.toHaveBeenCalled();

    vi.mocked(dependencies.rateLimit).mockResolvedValueOnce({
      allowed: false,
      unavailable: true,
      retryAfter: 60,
    });
    const unavailable = await handleEnterprisePost(
      request("{}"),
      "legacy",
      dependencies,
    );
    expect(unavailable.status).toBe(503);
  });

  it("returns only the server result and preserves the legacy success envelope", async () => {
    const canonical = await handleEnterprisePost(
      request(JSON.stringify({ outcome: "qualified" })),
      "canonical",
      dependencies,
    );
    expect(canonical.status).toBe(201);
    await expect(canonical.json()).resolves.toEqual({
      id: "application-1",
      status: "review",
    });

    const legacy = await handleEnterprisePost(
      request(JSON.stringify({ outcome: "qualified" })),
      "legacy",
      dependencies,
    );
    expect(legacy.status).toBe(201);
    await expect(legacy.json()).resolves.toEqual({
      success: true,
      id: "application-1",
      status: "review",
    });
    expect(dependencies.submit).toHaveBeenLastCalledWith(
      { outcome: "qualified" },
      "legacy",
      expect.objectContaining({ attribution: expect.any(Object) }),
    );
  });

  it("silently accepts a honeypot result and never exposes a synthetic id", async () => {
    vi.mocked(dependencies.submit).mockResolvedValueOnce({
      ok: true,
      spam: true,
      id: null,
      status: "review",
    });

    const response = await handleEnterprisePost(
      request(JSON.stringify({ website: "spam" })),
      "canonical",
      dependencies,
    );

    expect(response.status).toBe(202);
    await expect(response.json()).resolves.toEqual({ status: "review" });
  });
});
