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
});

describe("Opinly north-star preview boundary", () => {
  it("does not track, identify, or expose attribution inside a localized preview", () => {
    const api = opinlyApi();
    vi.stubGlobal("window", {
      location: { pathname: "/fr/admin/north-star/pricing" },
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
});

