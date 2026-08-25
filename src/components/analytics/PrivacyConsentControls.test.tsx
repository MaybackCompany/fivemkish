// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PrivacyConsentControls } from "@/components/analytics/PrivacyConsentControls";
import { ANALYTICS_CONSENT_COOKIE, getConsent } from "@/lib/consent";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("PrivacyConsentControls", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    window.localStorage.clear();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  it("allows analytics consent to be granted and revoked", async () => {
    await act(async () => root.render(<PrivacyConsentControls />));
    const buttons = container.querySelectorAll("button");

    await act(async () => buttons[1]?.click());
    expect(getConsent()).toBe("accepted");
    expect(container.textContent).toContain("enabled");

    await act(async () => buttons[0]?.click());
    expect(getConsent()).toBe("rejected");
    expect(container.textContent).toContain("disabled");
  });
});
