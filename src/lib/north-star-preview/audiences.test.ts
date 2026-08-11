import { describe, expect, it } from "vitest";

import { NORTH_STAR_AUDIENCE_PREVIEWS } from "@/lib/north-star-preview/audiences";

describe("north-star audience preview content", () => {
  it("defines three distinct, sample-only audience candidates", () => {
    expect(NORTH_STAR_AUDIENCE_PREVIEWS.map(({ id }) => id)).toEqual([
      "server",
      "developer",
      "store",
    ]);
    expect(
      new Set(
        NORTH_STAR_AUDIENCE_PREVIEWS.map(({ visual }) => visual.kind),
      ).size,
    ).toBe(3);

    for (const audience of NORTH_STAR_AUDIENCE_PREVIEWS) {
      expect(audience.sampleDataLabel).toMatch(/illustrative|sample|test/i);
      expect(audience.recognition.length).toBeGreaterThanOrEqual(3);
      expect(audience.visual.items.length).toBeGreaterThanOrEqual(5);
      expect(audience.sampleDeliverable.fields.length).toBeGreaterThanOrEqual(3);
      expect(audience.boundaries.length).toBeGreaterThanOrEqual(3);
      expect(audience.faq.length).toBeGreaterThanOrEqual(3);
    }

    expect(JSON.stringify(NORTH_STAR_AUDIENCE_PREVIEWS)).not.toMatch(
      /guaranteed (players|sales|income)|customer email|payment id|stripe id|quasar results/i,
    );
  });
});

