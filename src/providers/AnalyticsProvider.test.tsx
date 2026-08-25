// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const analytics = vi.hoisted(() => ({
  capture: vi.fn(),
  getPostHogSync: vi.fn(),
  initAnalytics: vi.fn(async () => {}),
  revokeAnalytics: vi.fn(),
  trackMarketingEvent: vi.fn(),
  pathname: "/",
}));
const consent = vi.hoisted(() => ({
  choice: null as "accepted" | "rejected" | null,
  listeners: new Set<(choice: "accepted" | "rejected") => void>(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => analytics.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/analytics", () => ({
  getPostHogSync: analytics.getPostHogSync,
  initAnalytics: analytics.initAnalytics,
  revokeAnalytics: analytics.revokeAnalytics,
  trackMarketingEvent: analytics.trackMarketingEvent,
}));

vi.mock("@/lib/consent", () => ({
  getConsent: () => consent.choice,
  hasAnalyticsConsent: () => consent.choice === "accepted",
  onConsentChange: (listener: (choice: "accepted" | "rejected") => void) => {
    consent.listeners.add(listener);
    return () => consent.listeners.delete(listener);
  },
}));

import { AnalyticsProvider } from "@/providers/AnalyticsProvider";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("AnalyticsProvider route boundary", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    consent.choice = "accepted";
    consent.listeners.clear();
    analytics.capture.mockReset();
    analytics.getPostHogSync.mockReset();
    analytics.getPostHogSync.mockReturnValue({
      __loaded: true,
      capture: analytics.capture,
    });
    analytics.initAnalytics.mockClear();
    analytics.revokeAnalytics.mockClear();
    analytics.trackMarketingEvent.mockClear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  async function renderAndSettle(): Promise<void> {
    await act(async () => {
      root.render(
        <AnalyticsProvider>
          <div>content</div>
        </AnalyticsProvider>,
      );
      await Promise.resolve();
    });
    await act(async () => {
      await vi.runAllTimersAsync();
      await Promise.resolve();
    });
  }

  async function choose(choice: "accepted" | "rejected"): Promise<void> {
    consent.choice = choice;
    await act(async () => {
      for (const listener of consent.listeners) listener(choice);
      await Promise.resolve();
    });
  }

  it("does not initialize PostHog or capture pageviews in a localized north-star preview", async () => {
    analytics.pathname = "/es/admin/north-star/developers";

    await renderAndSettle();

    expect(analytics.initAnalytics).not.toHaveBeenCalled();
    expect(analytics.capture).not.toHaveBeenCalled();
  });

  it("keeps PostHog initialization and pageviews active on public routes", async () => {
    analytics.pathname = "/pricing";

    await renderAndSettle();

    expect(analytics.initAnalytics).toHaveBeenCalledOnce();
    expect(analytics.capture).toHaveBeenCalledWith("$pageview", {
      $current_url: "/pricing",
    });
  });

  it("does not schedule, initialize, capture, or listen for marketing clicks before consent", async () => {
    analytics.pathname = "/pricing";
    consent.choice = "rejected";

    await renderAndSettle();
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(analytics.initAnalytics).not.toHaveBeenCalled();
    expect(analytics.capture).not.toHaveBeenCalled();
    expect(analytics.trackMarketingEvent).not.toHaveBeenCalled();
  });

  it("starts after late acceptance and stops after revocation", async () => {
    analytics.pathname = "/pricing";
    consent.choice = "rejected";

    await act(async () => {
      root.render(
        <AnalyticsProvider>
          <a href="/plans" data-marketing-event="content_cta_click">Plans</a>
        </AnalyticsProvider>,
      );
      await Promise.resolve();
    });
    expect(analytics.capture).not.toHaveBeenCalled();

    await choose("accepted");
    await act(async () => {
      await vi.runAllTimersAsync();
      await Promise.resolve();
    });
    container.querySelector("a")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await act(async () => Promise.resolve());

    expect(analytics.initAnalytics).toHaveBeenCalledOnce();
    expect(analytics.capture).toHaveBeenCalledWith("$pageview", {
      $current_url: "/pricing",
    });
    expect(analytics.trackMarketingEvent).toHaveBeenCalledOnce();

    await choose("rejected");
    container.querySelector("a")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await act(async () => Promise.resolve());

    expect(analytics.revokeAnalytics).toHaveBeenCalledOnce();
    expect(analytics.trackMarketingEvent).toHaveBeenCalledOnce();
  });
});
