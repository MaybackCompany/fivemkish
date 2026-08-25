import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("check-route-links", () => {
  it("accepts the canonical legacy registry when Next has no redirects hook", () => {
    const result = spawnSync(process.execPath, ["scripts/check-route-links.mjs"], {
      cwd: process.cwd(),
      encoding: "utf8",
    });

    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  });
});
