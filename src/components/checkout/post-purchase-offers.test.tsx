import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LeadUpsellOffer from "./LeadUpsellOffer";
import { SuccessCrossSell } from "./SuccessCrossSell";

describe("post-purchase offer truth", () => {
  it("does not render the retired timed lead upsell", () => {
    const html = renderToStaticMarkup(
      <LeadUpsellOffer
        sourceProductId="source-1"
        pathTag="developer"
        purchaseCreatedAt={new Date().toISOString()}
        outcomePromise="Mutable outcome"
        ticketInstructions="Mutable timing"
      />,
    );

    expect(html).toBe("");
  });

  it("links neutrally to the approved X-Ray instead of a retired checkout SKU", () => {
    const html = renderToStaticMarkup(<SuccessCrossSell locale="en" />);

    expect(html).toContain('href="/server-xray"');
    expect(html).not.toContain("server-growth-audit");
    expect(html).not.toContain("$79");
    expect(html).not.toContain("Power up");
  });
});
