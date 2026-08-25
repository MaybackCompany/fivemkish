import { describe, expect, it } from "vitest";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { buildPlanStructuredData } from "@/lib/offer-schema";

describe("visible plan structured data", () => {
  it("emits only the exact visible Membership and VIP prices", () => {
    const [membership] = buildPlanStructuredData(PUBLIC_PLAN_PAGES.membership, "en");
    const [vip] = buildPlanStructuredData(PUBLIC_PLAN_PAGES.vip, "en");

    expect(membership).toMatchObject({
      "@type": "Product",
      name: "FiveMCoach Membership",
      offers: [
        { priceCurrency: "EUR", price: "49.00", category: "monthly subscription" },
        { priceCurrency: "EUR", price: "399.00", category: "annual subscription" },
      ],
    });
    expect(vip).toMatchObject({
      "@type": "Product",
      name: "FiveMCoach VIP",
      offers: [
        { price: "199.00" },
        { price: "1669.00" },
      ],
    });
    expect(JSON.stringify([membership, vip])).not.toMatch(/aggregateRating|reviewCount/);
  });

  it("represents Enterprise as a scoped Service without inventing a price", () => {
    const [enterprise, breadcrumb] = buildPlanStructuredData(
      PUBLIC_PLAN_PAGES.enterprise,
      "en",
    );
    expect(enterprise).toMatchObject({
      "@type": "Service",
      name: "FiveMCoach Enterprise",
      serviceType: "Qualified, scoped FiveM implementation",
    });
    expect(enterprise).not.toHaveProperty("offers");
    expect(breadcrumb).toMatchObject({ "@type": "BreadcrumbList" });
  });
});
