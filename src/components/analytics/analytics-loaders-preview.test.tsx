import { renderToStaticMarkup } from "react-dom/server";
import type { ScriptHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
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

function analyticsMarkup(): string {
  return [
    renderToStaticMarkup(<GoogleTagManager />),
    renderToStaticMarkup(<GoogleTagManagerNoScript />),
    renderToStaticMarkup(<GoogleAnalytics />),
    renderToStaticMarkup(<OpinlyPixel />),
  ].join("\n");
}

describe("initial analytics loaders", () => {
  it("renders no third-party analytics loader on a full preview request", () => {
    route.pathname = "/de/admin/north-star/server-owners";

    const markup = analyticsMarkup();

    expect(markup).not.toContain("googletagmanager.com");
    expect(markup).not.toContain("GTM-NXQK88RT");
    expect(markup).not.toContain("static.opinly.ai");
  });

  it("keeps every existing analytics loader on public requests", () => {
    route.pathname = "/pricing";

    const markup = analyticsMarkup();

    expect(markup).toContain("googletagmanager.com");
    expect(markup).toContain("GTM-NXQK88RT");
    expect(markup).toContain("static.opinly.ai");
  });
});

