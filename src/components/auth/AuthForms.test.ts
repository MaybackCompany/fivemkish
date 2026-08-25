import { describe, expect, it, vi } from "vitest";
import { requestAuthJson, requestVerificationCodeResend } from "./AuthForms";

describe("auth JSON requests", () => {
  it("turns a network failure into a retryable error", async () => {
    const request = vi.fn().mockRejectedValue(new Error("offline"));

    const result = await requestAuthJson(
      "/api/auth/password-login",
      { email: "member@example.com", password: "secret" },
      request,
    );

    expect(result).toEqual({
      ok: false,
      error: "We couldn't reach the server. Check your connection and try again.",
    });
  });

  it("preserves Retry-After guidance for any auth submission", async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(null, { status: 429, headers: { "Retry-After": "60" } }),
    );

    const result = await requestAuthJson("/api/auth/register", {}, request);

    expect(result).toEqual({
      ok: false,
      error: "Too many requests. Please wait about 1 minute before trying again.",
    });
  });
});

describe("verification-code resend", () => {
  it("reports success only after a 2xx response", async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    const result = await requestVerificationCodeResend(
      "member@example.com",
      "en",
      request,
    );

    expect(result).toEqual({ ok: true });
    expect(request).toHaveBeenCalledWith(
      "/api/auth/resend-verification",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "member@example.com", locale: "en" }),
      }),
    );
  });

  it("surfaces the endpoint error so the caller remains retryable", async () => {
    const request = vi.fn().mockResolvedValue(
      Response.json({ error: "Email delivery is temporarily unavailable." }, { status: 503 }),
    );

    const result = await requestVerificationCodeResend(
      "member@example.com",
      "en",
      request,
    );

    expect(result).toEqual({
      ok: false,
      error: "Email delivery is temporarily unavailable.",
    });
  });

  it("preserves Retry-After guidance on a rate limit", async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 429,
        headers: { "Retry-After": "120" },
      }),
    );

    const result = await requestVerificationCodeResend(
      "member@example.com",
      "en",
      request,
    );

    expect(result).toEqual({
      ok: false,
      error: "Too many requests. Please wait about 2 minutes before trying again.",
    });
  });

  it("does not turn a network failure into a success", async () => {
    const request = vi.fn().mockRejectedValue(new Error("offline"));

    const result = await requestVerificationCodeResend(
      "member@example.com",
      "en",
      request,
    );

    expect(result.ok).toBe(false);
  });
});
