import { afterEach, describe, expect, it, vi } from "vitest";

const { opinlyTrack } = vi.hoisted(() => ({ opinlyTrack: vi.fn() }));

vi.mock("@/lib/opinly-pixel", () => ({ opinlyTrack }));

import { trackEvent } from "@/lib/analytics";

function browserAt(pathname: string): void {
  vi.stubGlobal("window", { location: { pathname } });
}

afterEach(() => {
  opinlyTrack.mockClear();
  vi.unstubAllGlobals();
});

describe("analytics on north-star preview routes", () => {
  it("drops normal conversion events inside the preview", () => {
    browserAt("/admin/north-star/pricing");

    trackEvent("begin_checkout", { source: "should-never-ship" });

    expect(opinlyTrack).not.toHaveBeenCalled();
  });

  it("preserves normal conversion events outside the preview", () => {
    browserAt("/pricing");

    trackEvent("begin_checkout", { source: "public-pricing" });

    expect(opinlyTrack).toHaveBeenCalledWith("begin_checkout", {
      source: "public-pricing",
    });
  });
});

