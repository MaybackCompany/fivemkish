import { afterEach, describe, expect, it, vi } from "vitest";

const { opinlyTrack, revokeOpinlyAnalytics } = vi.hoisted(() => ({
  opinlyTrack: vi.fn(),
  revokeOpinlyAnalytics: vi.fn(),
}));
const consent = vi.hoisted(() => ({ accepted: false }));

vi.mock("@/lib/opinly-pixel", () => ({ opinlyTrack, revokeOpinlyAnalytics }));
vi.mock("@/lib/consent", () => ({
  hasAnalyticsConsent: () => consent.accepted,
}));

import { revokeAnalytics, trackEvent } from "@/lib/analytics";

function browserAt(pathname: string): void {
  vi.stubGlobal("window", { location: { pathname } });
}

afterEach(() => {
  consent.accepted = false;
  opinlyTrack.mockClear();
  revokeOpinlyAnalytics.mockClear();
  vi.unstubAllGlobals();
});

describe("analytics on north-star preview routes", () => {
  it("drops normal conversion events inside the preview", () => {
    browserAt("/admin/north-star/pricing");

    trackEvent("begin_checkout", { source: "should-never-ship" });

    expect(opinlyTrack).not.toHaveBeenCalled();
  });

  it("preserves normal conversion events outside the preview", () => {
    consent.accepted = true;
    browserAt("/pricing");

    trackEvent("begin_checkout", { source: "public-pricing" });

    expect(opinlyTrack).toHaveBeenCalledWith("begin_checkout", {
      source: "public-pricing",
    });
  });

  it("drops normal conversion events outside the preview without consent", () => {
    browserAt("/pricing");

    trackEvent("begin_checkout", { source: "rejected" });

    expect(opinlyTrack).not.toHaveBeenCalled();
  });

  it("reloads after revocation when already-executed vendor code needs teardown", () => {
    const reload = vi.fn();
    const gtag = vi.fn();
    vi.stubGlobal("window", {
      location: { pathname: "/pricing", reload },
      opinly: { track: vi.fn(), identify: vi.fn(), page: vi.fn() },
      gtag,
    });

    revokeAnalytics();

    expect(revokeOpinlyAnalytics).toHaveBeenCalledOnce();
    expect(gtag).toHaveBeenCalledWith("consent", "update", expect.objectContaining({
      analytics_storage: "denied",
    }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads after revocation when GTM loaded without defining gtag", () => {
    const reload = vi.fn();
    vi.stubGlobal("window", {
      location: { pathname: "/pricing", reload },
      dataLayer: [{ event: "gtm.js" }],
    });

    revokeAnalytics();

    expect(revokeOpinlyAnalytics).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });
});
