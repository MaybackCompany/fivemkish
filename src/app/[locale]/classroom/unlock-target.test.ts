import { describe, expect, it } from "vitest";
import { unlockTarget } from "./unlock-target";

describe("unlockTarget", () => {
  it("sends Enterprise-only courses through qualification", () => {
    expect(unlockTarget(4)).toEqual({
      label: "Enterprise",
      href: "/apply?offer=enterprise",
    });
  });
});
