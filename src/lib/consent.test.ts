// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_COOKIE,
  getConsent,
  hasAnalyticsConsent,
  onConsentChange,
  requestHasAnalyticsConsent,
  setConsent,
} from "@/lib/consent";

describe("analytics consent persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  it("mirrors an explicit choice for client and edge consent checks", () => {
    const listener = vi.fn();
    const off = onConsentChange(listener);

    setConsent("accepted");

    expect(getConsent()).toBe("accepted");
    expect(hasAnalyticsConsent()).toBe(true);
    expect(document.cookie).toContain(`${ANALYTICS_CONSENT_COOKIE}=accepted`);
    expect(listener).toHaveBeenCalledWith("accepted");
    off();
  });

  it("falls back to the consent cookie when local storage is unavailable", () => {
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=accepted; Path=/; SameSite=Lax`;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    expect(getConsent()).toBe("accepted");
    expect(hasAnalyticsConsent()).toBe(true);
  });

  it("fails closed when persisted consent stores conflict", () => {
    window.localStorage.setItem("cookie_consent", "accepted");
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=rejected; Path=/; SameSite=Lax`;

    expect(getConsent()).toBe("rejected");
    expect(hasAnalyticsConsent()).toBe(false);
  });

  it("notifies this tab when another tab revokes analytics", () => {
    setConsent("accepted");
    const listener = vi.fn();
    const off = onConsentChange(listener);

    window.localStorage.setItem("cookie_consent", "rejected");
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=rejected; Path=/; SameSite=Lax`;
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "cookie_consent",
        oldValue: "accepted",
        newValue: "rejected",
        storageArea: window.localStorage,
      }),
    );

    expect(listener).toHaveBeenCalledWith("rejected");
    off();
  });

  it("reads accepted analytics consent from an exact request cookie", () => {
    expect(
      requestHasAnalyticsConsent(
        new Request("https://fivemcoach.com", {
          headers: { cookie: "other=1; analytics_consent=accepted" },
        }),
      ),
    ).toBe(true);
    expect(
      requestHasAnalyticsConsent(
        new Request("https://fivemcoach.com", {
          headers: { cookie: "analytics_consent=rejected" },
        }),
      ),
    ).toBe(false);
    expect(requestHasAnalyticsConsent(new Request("https://fivemcoach.com"))).toBe(false);
  });
});
