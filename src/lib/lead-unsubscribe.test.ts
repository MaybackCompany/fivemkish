import { describe, expect, it } from "vitest";
import {
  getLeadUnsubscribeUrl,
  isValidLeadUnsubscribeToken,
} from "@/lib/lead-unsubscribe";

describe("lead unsubscribe contract", () => {
  it("builds a tokenized first-party URL", () => {
    expect(getLeadUnsubscribeUrl("lead_token_fixed_123456")).toContain(
      "/api/leads/unsubscribe?token=lead_token_fixed_123456",
    );
  });

  it("rejects malformed or suspicious tokens", () => {
    expect(isValidLeadUnsubscribeToken("lead_token_fixed_123456")).toBe(true);
    expect(isValidLeadUnsubscribeToken("short")).toBe(false);
    expect(isValidLeadUnsubscribeToken("token<script>alert(1)</script>")).toBe(false);
  });
});
