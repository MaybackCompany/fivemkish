import { afterEach, describe, expect, it, vi } from "vitest";

import {
  opinlyAnonId,
  opinlyIdentify,
  opinlyTrack,
} from "@/lib/opinly-pixel";

function opinlyApi() {
  return {
    anonId: "anon-preview-test",
    identify: vi.fn(),
    page: vi.fn(),
    track: vi.fn(),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Opinly north-star preview boundary", () => {
  it("does not track, identify, or expose attribution inside a localized preview", () => {
    const api = opinlyApi();
    vi.stubGlobal("window", {
      location: { pathname: "/fr/admin/north-star/pricing" },
      localStorage: { getItem: () => "accepted" },
      opinly: api,
    });

    opinlyTrack("begin_checkout", { source: "internal-preview" });
    opinlyIdentify({ email: "admin@example.com", userId: "admin-1" });

    expect(api.track).not.toHaveBeenCalled();
    expect(api.identify).not.toHaveBeenCalled();
    expect(opinlyAnonId()).toBeNull();
  });

  it("preserves tracking, identity, and attribution on public routes", () => {
    const api = opinlyApi();
    vi.stubGlobal("window", {
      location: { pathname: "/pricing" },
      localStorage: { getItem: () => "accepted" },
      opinly: api,
    });

    opinlyTrack("begin_checkout", { source: "public-pricing" });
    opinlyIdentify({ email: "owner@example.com", userId: "owner-1" });

    expect(api.track).toHaveBeenCalledWith(
      "begin_checkout",
      { source: "public-pricing" },
      undefined,
    );
    expect(api.identify).toHaveBeenCalledWith({
      email: "owner@example.com",
      userId: "owner-1",
    });
    expect(opinlyAnonId()).toBe("anon-preview-test");
  });

  it("drops pre-consent work instead of queueing it for later acceptance", () => {
    vi.useFakeTimers();
    let choice: string | null = null;
    const browser: {
      location: { pathname: string };
      localStorage: { getItem: () => string | null };
      opinly?: ReturnType<typeof opinlyApi>;
    } = {
      location: { pathname: "/pricing" },
      localStorage: { getItem: () => choice },
    };
    vi.stubGlobal("window", browser);

    opinlyTrack("begin_checkout", { source: "before-consent" });
    choice = "accepted";
    browser.opinly = opinlyApi();
    vi.runAllTimers();

    expect(browser.opinly.track).not.toHaveBeenCalled();
  });

  it("drops tracking, identity, and anon ids after consent is revoked", () => {
    let choice: string | null = "accepted";
    const api = opinlyApi();
    vi.stubGlobal("window", {
      location: { pathname: "/pricing" },
      localStorage: { getItem: () => choice },
      opinly: api,
    });

    opinlyTrack("begin_checkout", { source: "accepted" });
    choice = "rejected";
    opinlyTrack("add_payment_info", { source: "revoked" });
    opinlyIdentify({ email: "owner@example.com", userId: "owner-1" });

    expect(api.track).toHaveBeenCalledTimes(1);
    expect(api.identify).not.toHaveBeenCalled();
    expect(opinlyAnonId()).toBeNull();
  });
});
