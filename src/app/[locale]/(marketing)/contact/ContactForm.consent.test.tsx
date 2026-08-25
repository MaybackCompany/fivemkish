// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "@/app/[locale]/(marketing)/contact/ContactForm";
import { encodeFirstTouch } from "@/lib/attribution";
import {
  ANALYTICS_CONSENT_COOKIE,
  hasAnalyticsConsent,
  setConsent,
} from "@/lib/consent";

const analytics = vi.hoisted(() => ({ trackMarketingEvent: vi.fn() }));

vi.mock("@/lib/analytics", () => ({
  trackMarketingEvent: analytics.trackMarketingEvent,
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("ContactForm analytics consent boundary", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
    analytics.trackMarketingEvent.mockReset();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  async function renderAndSubmit(): Promise<Record<string, unknown>> {
    await act(async () => {
      root.render(<ContactForm />);
      await Promise.resolve();
    });
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
    await act(async () => {
      container.querySelector("form")?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    return JSON.parse(String(init.body)) as Record<string, unknown>;
  }

  it("does not store or submit campaign attribution without consent", async () => {
    window.history.replaceState({}, "", "/contact?utm_source=discord");
    setConsent("rejected");

    const body = await renderAndSubmit();
    const meta = body.meta as Record<string, unknown>;

    expect(window.localStorage.getItem("fivemcoach:first-touch")).toBeNull();
    expect(meta.utmSource).toBe("");
    expect(meta.firstTouchSource).toBe("direct");
    expect(meta.currentPath).toBe("/contact");
  });

  it("reuses canonical first-touch attribution after consent", async () => {
    window.history.replaceState({}, "", "/contact?utm_source=discord");
    window.localStorage.setItem(
      "qu_ft",
      encodeFirstTouch({ source: "youtube", path: "/guide", ts: "2026-08-20T00:00:00.000Z" }),
    );
    setConsent("accepted");
    expect(hasAnalyticsConsent()).toBe(true);
    expect(window.localStorage.getItem("qu_ft")).not.toBeNull();

    const body = await renderAndSubmit();
    const meta = body.meta as Record<string, unknown>;

    expect(meta.firstTouchSource).toBe("youtube");
    expect(meta.firstTouchPath).toBe("/guide");
    expect(meta.utmSource).toBe("discord");
  });
});
