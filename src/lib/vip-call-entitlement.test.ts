import { describe, expect, it } from "vitest";
import { resolveEntitlement } from "./access-control";

describe("VIP recurring call entitlement", () => {
  it.each(["monthly", "yearly"] as const)(
    "unlocks booking for a paid VIP on %s billing",
    (cadence) => {
      const entitlement = resolveEntitlement({
        permissionLevel: 3,
        isLifetime: false,
        discordRoleIds: [],
        isAdmin: false,
        cadenceOverride: cadence,
      });

      expect(entitlement.tier).toBe("elite");
      expect(entitlement.cadence).toBe(cadence);
      expect(entitlement.modules.booking).toBe("unlocked");
    },
  );

  it("keeps Membership booking locked", () => {
    const entitlement = resolveEntitlement({
      permissionLevel: 2,
      isLifetime: false,
      discordRoleIds: [],
      isAdmin: false,
      cadenceOverride: "monthly",
    });

    expect(entitlement.tier).toBe("builder");
    expect(entitlement.modules.booking).toBe("locked");
  });
});
