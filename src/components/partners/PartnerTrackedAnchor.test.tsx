// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DISCORD_INVITE_URL } from "@/lib/brand";
import {
  PARTNER_APPLICATION_CLICK_EVENT,
  PARTNER_OUTBOUND_CLICK_EVENT,
} from "@/lib/partner-analytics";
import { PartnerTrackedAnchor } from "./PartnerTrackedAnchor";

const { trackEvent } = vi.hoisted(() => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({ trackEvent }));

describe("PartnerTrackedAnchor", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
      .IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    trackEvent.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("keeps the real outbound href and records the bounded partner payload", () => {
    act(() => {
      root.render(
        <PartnerTrackedAnchor
          href="https://five-forge.com/"
          event="outbound"
          partner="fiveforge"
          placement="dossier_link"
          kind="official"
          policy="editorial"
          locale="en"
        >
          Visit FiveForge
        </PartnerTrackedAnchor>,
      );
    });

    const anchor = container.querySelector("a");
    expect(anchor?.getAttribute("href")).toBe("https://five-forge.com/");
    anchor?.addEventListener("click", (event) => event.preventDefault());
    act(() => {
      anchor?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(trackEvent).toHaveBeenCalledWith(PARTNER_OUTBOUND_CLICK_EVENT, {
      partner: "fiveforge",
      placement: "dossier_link",
      kind: "official",
      host: "five-forge.com",
      policy: "editorial",
      locale: "en",
    });
  });

  it("records the application event without replacing the Discord href", () => {
    act(() => {
      root.render(
        <PartnerTrackedAnchor
          href={DISCORD_INVITE_URL}
          event="application"
          placement="partners_footer"
          locale="en"
        >
          Talk partnerships on Discord
        </PartnerTrackedAnchor>,
      );
    });

    const anchor = container.querySelector("a");
    expect(anchor?.getAttribute("href")).toBe(DISCORD_INVITE_URL);
    anchor?.addEventListener("click", (event) => event.preventDefault());
    act(() => {
      anchor?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(trackEvent).toHaveBeenCalledWith(PARTNER_APPLICATION_CLICK_EVENT, {
      placement: "partners_footer",
      host: new URL(DISCORD_INVITE_URL).hostname,
      locale: "en",
    });
  });
});

