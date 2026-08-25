import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const checkoutRoot = join(process.cwd(), "src/app/[locale]/checkout");
const success = readFileSync(join(checkoutRoot, "success/SuccessClient.tsx"), "utf8");
const legacyReturn = readFileSync(join(checkoutRoot, "return/ReturnClient.tsx"), "utf8");

describe("subscription onboarding handoff", () => {
  it("routes both checkout success surfaces through the server onboarding gate", () => {
    expect(success).toContain('href={localizedPath(locale, "/onboarding")}');
    expect(success).not.toContain("or go to dashboard");
    expect(success).toContain('fetch("/api/me")');
    expect(success).toContain("Payment confirmed. Access is still provisioning.");
    expect(legacyReturn).toContain('fetch("/api/me")');
    expect(legacyReturn).toContain(
      'const ctaHref = localizedPath(locale, "/onboarding");',
    );
  });
});
