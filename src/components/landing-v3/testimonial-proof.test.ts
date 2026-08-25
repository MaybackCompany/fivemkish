import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  databaseProofStories,
  proofInitials,
} from "./testimonial-proof";

describe("Landing V3 testimonial proof", () => {
  it("maps every valid approved API record without inventing an avatar", () => {
    const stories = databaseProofStories({
      testimonials: [
        { id: "one", biggestWin: "Shipped the migration.", displayName: "Alex Doe", pathType: "developer" },
        { id: "two", biggestWin: "Launched the server.", displayName: "Sam", pathType: "server_owner" },
        { id: "bad", biggestWin: "", displayName: "Missing quote", pathType: "developer" },
      ],
    });

    expect(stories).toHaveLength(2);
    expect(stories[0]).toMatchObject({
      source: "database",
      sourceId: "one",
      role: "FiveM Developer",
    });
    expect(stories[0]).not.toHaveProperty("avatar");
    expect(stories[1].role).toBe("FiveM Server Owner");
  });

  it("provides stable initials and keeps the proof component free of marquee and rating claims", () => {
    expect(proofInitials("Alex Doe")).toBe("AD");
    expect(proofInitials("Sam")).toBe("S");

    const source = readFileSync(
      join(process.cwd(), "src/components/landing-v3/ProofAuthority.tsx"),
      "utf8",
    );
    expect(source).toContain('fetch("/api/testimonials"');
    expect(source).not.toMatch(/marquee|rating|stars?/i);
  });
});
