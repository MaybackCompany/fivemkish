// @vitest-environment jsdom

import { act } from "react";
import type { ScriptHTMLAttributes } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_COOKIE, setConsent } from "@/lib/consent";

const route = vi.hoisted(() => ({ pathname: "/" }));
const identity = vi.hoisted(() => ({
  user: { user: { email: "owner@example.com", id: "owner-1" } },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
}));

vi.mock("@/providers/UserProvider", () => ({
  useUser: () => identity,
}));

vi.mock("next/script", async () => {
  const React = await vi.importActual<typeof import("react")>("react");
  return {
    default: (
      props: ScriptHTMLAttributes<HTMLScriptElement> & { strategy?: string },
    ) => {
      const scriptProps = { ...props };
      delete scriptProps.strategy;
      return React.createElement("script", scriptProps);
    },
  };
});

import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import {
  GoogleTagManager,
  GoogleTagManagerNoScript,
} from "@/components/analytics/GoogleTagManager";
import { OpinlyPixel } from "@/components/analytics/OpinlyPixel";
import { OpinlyIdentify } from "@/components/analytics/OpinlyIdentify";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

function AnalyticsLoaders() {
  return (
    <>
      <GoogleTagManager />
      <GoogleTagManagerNoScript />
      <GoogleAnalytics />
      <OpinlyPixel />
    </>
  );
}

describe("consent-gated analytics loaders", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    route.pathname = "/pricing";
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  async function renderAndSettle(): Promise<void> {
    await act(async () => {
      root.render(<AnalyticsLoaders />);
      await Promise.resolve();
    });
  }

  it("renders no third-party loader or noscript before hydration consent", () => {
    const markup = renderToStaticMarkup(<AnalyticsLoaders />);

    expect(markup).not.toContain("googletagmanager.com");
    expect(markup).not.toContain("GTM-NXQK88RT");
    expect(markup).not.toContain("static.opinly.ai");
  });

  it("loads after acceptance and unmounts again after revocation", async () => {
    await renderAndSettle();
    expect(container.innerHTML).not.toContain("googletagmanager.com");
    expect(container.innerHTML).not.toContain("static.opinly.ai");

    await act(async () => {
      setConsent("accepted");
      await Promise.resolve();
    });
    expect(container.innerHTML).toContain("googletagmanager.com");
    expect(container.innerHTML).toContain("GTM-NXQK88RT");
    expect(container.innerHTML).toContain("static.opinly.ai");

    await act(async () => {
      setConsent("rejected");
      await Promise.resolve();
    });
    expect(container.innerHTML).not.toContain("googletagmanager.com");
    expect(container.innerHTML).not.toContain("GTM-NXQK88RT");
    expect(container.innerHTML).not.toContain("static.opinly.ai");
  });

  it("unmounts vendors when another tab revokes consent", async () => {
    setConsent("accepted");
    await renderAndSettle();
    expect(container.innerHTML).toContain("googletagmanager.com");
    expect(container.innerHTML).toContain("static.opinly.ai");

    await act(async () => {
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
      await Promise.resolve();
    });

    expect(container.innerHTML).not.toContain("googletagmanager.com");
    expect(container.innerHTML).not.toContain("static.opinly.ai");
  });

  it("keeps every loader blocked in a north-star preview after acceptance", async () => {
    route.pathname = "/de/admin/north-star/server-owners";
    setConsent("accepted");

    await renderAndSettle();

    expect(container.innerHTML).not.toContain("googletagmanager.com");
    expect(container.innerHTML).not.toContain("GTM-NXQK88RT");
    expect(container.innerHTML).not.toContain("static.opinly.ai");
  });

  it("identifies only after acceptance and does not re-identify after revocation", async () => {
    const identify = vi.fn();
    window.opinly = {
      anonId: "anon-consent-test",
      identify,
      page: vi.fn(),
      track: vi.fn(),
    };

    await act(async () => {
      root.render(<OpinlyIdentify />);
      await Promise.resolve();
    });
    expect(identify).not.toHaveBeenCalled();

    await act(async () => {
      setConsent("accepted");
      await Promise.resolve();
    });
    expect(identify).toHaveBeenCalledOnce();
    expect(identify).toHaveBeenCalledWith({
      email: "owner@example.com",
      userId: "owner-1",
    });

    await act(async () => {
      setConsent("rejected");
      root.render(<OpinlyIdentify />);
      await Promise.resolve();
    });
    expect(identify).toHaveBeenCalledOnce();
  });
});
