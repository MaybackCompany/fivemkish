import { afterEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({
  capture: vi.fn(),
  init: vi.fn(),
}));

vi.mock("posthog-js", () => ({ default: posthog }));

import { initAnalytics } from "@/lib/analytics";

interface CapturedEvent {
  uuid: string;
  event: string;
  properties: Record<string, unknown>;
}

interface PreviewSafePostHogConfig {
  autocapture:
    | boolean
    | {
        url_ignorelist?: RegExp[];
      };
  before_send?: (event: CapturedEvent | null) => CapturedEvent | null;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("PostHog north-star preview defense", () => {
  it("skips preview initialization, then initializes safely on a public route", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "ph_test_preview_boundary");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://us.i.posthog.com");
    const browser = {
      location: {
        href: "https://fivemcoach.com/admin/north-star",
        pathname: "/admin/north-star",
      },
    };
    vi.stubGlobal("window", browser);

    await initAnalytics();

    expect(posthog.init).not.toHaveBeenCalled();

    browser.location = {
      href: "https://fivemcoach.com/pricing",
      pathname: "/pricing",
    };
    await initAnalytics();

    expect(posthog.init).toHaveBeenCalledOnce();
    const config = posthog.init.mock.calls[0]?.[1] as PreviewSafePostHogConfig;
    expect(config.before_send).toBeTypeOf("function");

    const previewEvent: CapturedEvent = {
      uuid: "preview-event",
      event: "$autocapture",
      properties: {
        $current_url:
          "https://fivemcoach.com/pt-BR/admin/north-star/tebex-stores?mode=draft",
      },
    };
    const publicEvent: CapturedEvent = {
      uuid: "public-event",
      event: "$autocapture",
      properties: { $current_url: "https://fivemcoach.com/pricing" },
    };

    expect(config.before_send?.(previewEvent)).toBeNull();
    expect(config.before_send?.(publicEvent)).toBe(publicEvent);

    expect(config.autocapture).not.toBe(true);
    const ignorelist =
      typeof config.autocapture === "object"
        ? (config.autocapture.url_ignorelist ?? [])
        : [];
    const isIgnored = (url: string) =>
      ignorelist.some((pattern) => pattern.test(url));

    expect(
      isIgnored("https://fivemcoach.com/admin/north-star?mode=draft"),
    ).toBe(true);
    expect(
      isIgnored("https://fivemcoach.com/de/admin/north-star/server-owners"),
    ).toBe(true);
    expect(isIgnored("https://fivemcoach.com/pricing")).toBe(false);
  });
});

