import { describe, expect, it } from "vitest";
import {
  authErrorMessage,
  authRouteWithCallback,
  normalizeLocalCallback,
  resolveAuthCallback,
} from "./routing";

describe("auth callback routing", () => {
  it("preserves a local School destination including query and hash", () => {
    expect(normalizeLocalCallback("/es/school/lessons/lua?step=2#exercise")).toBe(
      "/es/school/lessons/lua?step=2#exercise",
    );
  });

  it.each([
    "https://evil.test/path",
    "//evil.test/path",
    "/\\evil.test/path",
    "/%5cevil.test/path",
    "/%252f%252fevil.test/path",
  ])("rejects the unsafe callback %s", (value) => {
    expect(normalizeLocalCallback(value)).toBeNull();
  });

  it("uses the locale dashboard when both callback candidates are unsafe", () => {
    expect(resolveAuthCallback("es", "//evil.test", "https://evil.test")).toBe(
      "/es/dashboard",
    );
    expect(resolveAuthCallback("en")).toBe("/dashboard");
  });

  it("carries a safe destination between auth routes", () => {
    expect(authRouteWithCallback("fr", "/sign-up", "/fr/school")).toBe(
      "/fr/sign-up?callbackUrl=%2Ffr%2Fschool",
    );
  });

  it("maps provider errors without exposing raw values", () => {
    expect(authErrorMessage("OAuthAccountNotLinked")).toContain("another sign-in method");
    expect(authErrorMessage("internal-provider-stack")).toBe(
      "We could not complete sign-in. Please try again.",
    );
  });
});
