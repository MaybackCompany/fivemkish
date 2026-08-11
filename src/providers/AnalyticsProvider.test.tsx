// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const analytics = vi.hoisted(() => ({
  capture: vi.fn(),
  getPostHogSync: vi.fn(),
  initAnalytics: vi.fn(async () => {}),
  pathname: "/",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => analytics.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/analytics", () => ({
  getPostHogSync: analytics.getPostHogSync,
  initAnalytics: analytics.initAnalytics,
}));

vi.mock("@/lib/consent", () => ({
  hasAnalyticsConsent: () => true,
  onConsentChange: () => () => {},
}));

import { AnalyticsProvider } from "@/providers/AnalyticsProvider";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("AnalyticsProvider route boundary", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    analytics.capture.mockReset();
    analytics.getPostHogSync.mockReset();
    analytics.getPostHogSync.mockReturnValue({
      __loaded: true,
      capture: analytics.capture,
    });
    analytics.initAnalytics.mockClear();
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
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
});

