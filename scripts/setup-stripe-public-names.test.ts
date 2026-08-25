import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("setup-stripe public offer names", () => {
  it("uses Membership/VIP for Stripe-visible names while preserving legacy metadata keys", () => {
    const source = readFileSync(join(process.cwd(), "scripts", "setup-stripe.ts"), "utf8");

    expect(source).toContain('name: "Membership"');
    expect(source).toContain('name: "VIP"');
    expect(source).toContain('metadataKey: "pro"');
    expect(source).toContain('metadataKey: "elite"');
    expect(source).not.toMatch(/(?:name|nickname): "(?:Builder|Elite)(?:\s|\")/);
  });
});
