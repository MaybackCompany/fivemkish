// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnnualConversionBanner } from "./AnnualConversionBanner";
import { BillingOverviewTab } from "./BillingOverviewTab";
import { LifetimeUpsellBanner } from "./LifetimeUpsellBanner";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const userState = vi.hoisted(() => ({ isLifetime: false }));

vi.mock("next-intl", () => ({ useLocale: () => "en" }));
vi.mock("@/providers/UserProvider", () => ({
  useUser: () => ({ user: { isLifetime: userState.isLifetime }, loading: false }),
}));

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  localStorage.clear();
  userState.isLifetime = false;
  vi.restoreAllMocks();
});

async function renderWithResponse(component: React.ReactNode, payload: unknown) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => payload,
  } as Response);
  const container = document.createElement("div");
  document.body.append(container);
  await act(async () => {
    root = createRoot(container);
    root.render(component);
  });
  return container.textContent ?? "";
}

describe("billing public offer labels", () => {
  it("normalizes a stored Builder annual-conversion label and removes unsupported guarantees", async () => {
    const text = await renderWithResponse(<AnnualConversionBanner />, {
      show: true,
      tierName: "Builder",
      tierSlug: "pro",
      monthlyPrice: 4900,
      yearlyPrice: 39900,
      savingsYearly: 18900,
      daysOnPlan: 20,
    });

    expect(text).toContain("Membership yearly");
    expect(text).not.toMatch(/Builder|Ship It Guarantee/i);
  });

  it("withholds the retired lifetime upsell even when stale data says it is eligible", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        show: true,
        tierName: "Elite",
        tierSlug: "elite",
        lifetimePrice: 59999,
        yearlyPrice: 166900,
        daysOnYearly: 100,
        milestonesDone: 4,
      }),
    } as Response);
    await act(async () => {
      root = createRoot(container);
      root.render(<LifetimeUpsellBanner />);
    });

    expect(container.textContent).toBe("");
    expect(container.querySelector("a")).toBeNull();
  });

  it("normalizes a stored Builder lifetime label in the billing overview", async () => {
    userState.isLifetime = true;
    const text = await renderWithResponse(<BillingOverviewTab />, {
      subscription: null,
      lifetime: {
        tierName: "Builder",
        tierSlug: "pro",
        amountMinor: 39900,
        currency: "EUR",
        purchasedAt: "2026-08-19T00:00:00.000Z",
        features: [],
      },
    });

    expect(text).toContain("Membership");
    expect(text).not.toContain("Builder");
  });
});
