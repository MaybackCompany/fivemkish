import { describe, expect, it } from "vitest";
import { CAMPAIGNS } from "./campaigns";
import { formatMinorUnits } from "../pricing-matrix";

describe("billing confirmation email currency contract", () => {
  it.each([
    ["Membership", 39_900],
    ["VIP", 166_900],
  ] as const)("renders the canonical annual %s EUR amount", (tierName, amount) => {
    const html = CAMPAIGNS["conversion.sendYearlyConversionConfirmation"].render({
      displayName: "Alex",
      tierName,
      yearlyPriceCents: amount,
      currency: "EUR",
      unsubUrl: "/unsubscribe",
    });

    expect(html).toContain(formatMinorUnits(amount, "EUR"));
    expect(html).not.toContain(`$${amount / 100}`);
  });

  it("renders the canonical VIP monthly EUR amount after a tier upgrade", () => {
    const html = CAMPAIGNS["conversion.sendTierUpgradeConfirmation"].render({
      displayName: "Alex",
      fromTierName: "Membership",
      toTierName: "VIP",
      newPriceCents: 19_900,
      currency: "EUR",
      intervalLabel: "month",
      unsubUrl: "/unsubscribe",
    });

    expect(html).toContain(`${formatMinorUnits(19_900, "EUR")}/month`);
    expect(html).not.toContain("$199");
  });
});
