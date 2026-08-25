import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

import { StoreMemberUpgrade } from "@/app/[locale]/(marketing)/store/_components/StoreMemberUpgrade";
import { SeatUpsellModal } from "./sections/SeatUpsellModal";

describe("customer-facing legacy offer fixtures", () => {
  it("renders public Membership/VIP names in the member store upgrade", () => {
    const html = renderToStaticMarkup(
      <StoreMemberUpgrade
        offer={{
          nextSlug: "elite",
          kind: "difference",
          payCents: 150000,
          fullCents: 166900,
          saveCents: 16900,
          daysLeftInWindow: 4,
        }}
        nextTierName="Elite"
        currentTierName="Builder"
        interval="yearly"
        nextFeatures={[]}
        isLifetime={false}
        locale="en"
        payLabel="€1,500"
        fullLabel="€1,669"
        saveLabel="€169"
        showSave
      />,
    );

    expect(html).toContain("Membership");
    expect(html).toContain("VIP");
    expect(html).not.toMatch(/Builder|Elite/);
  });

  it("renders a public VIP label in the seat upsell", () => {
    const html = renderToStaticMarkup(
      <SeatUpsellModal
        info={{
          seatsPurchased: 1,
          seatsUsed: 1,
          seatPriceMinor: null,
          currency: "EUR",
          interval: "yearly",
          tierName: "Elite",
          purchasable: false,
        }}
        onClose={() => {}}
        onPurchased={() => {}}
      />,
    );

    expect(html).toContain("VIP");
    expect(html).not.toContain("Elite");
  });
});
