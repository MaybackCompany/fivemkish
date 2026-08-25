import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildSchoolJsonLd } from "./page";

describe("school public offer schema", () => {
  it("counts only the four approved Membership/VIP recurring options", () => {
    const schema = JSON.stringify(buildSchoolJsonLd());

    expect(schema).toContain('"offerCount":4');
    expect(schema).toContain('"lowPrice":"49.00"');
    expect(schema).toContain('"highPrice":"1669.00"');
    expect(schema).not.toMatch(/lifetime|349\.99|599\.99/i);
  });
});
