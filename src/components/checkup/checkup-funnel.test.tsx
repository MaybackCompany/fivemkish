// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: (namespace: string) => (key: string) => {
    const value = `${namespace}.${key}`.split(".").reduce<unknown>(
      (node, part) => node && typeof node === "object"
        ? (node as Record<string, unknown>)[part]
        : undefined,
      en,
    );
    return typeof value === "string" ? value : key;
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
const trackEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ trackEvent }));

import { ServerCheckup } from "./ServerCheckup";

describe("focused Server Checkup funnel", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    trackEvent.mockReset();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<ServerCheckup />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function choose(label: string) {
    const button = [...container.querySelectorAll("button")]
      .find((candidate) => candidate.textContent?.includes(label));
    expect(button, label).toBeTruthy();
    await act(async () => button?.click());
  }

  async function completeVipRoute() {
    await choose("A FiveM server");
    await choose("I am building it now");
    await choose("QBCore");
    await choose("I do not know what to build next");
    await choose("I want private guidance while I build");
    await choose("Prepare the server for launch");
  }

  it("uses explicit support intent and hands VIP off to its pricing page", async () => {
    await completeVipRoute();

    const primary = container.querySelector<HTMLAnchorElement>('[data-checkup-primary="true"]');
    expect(primary?.getAttribute("href")).toBe("/plans/vip?path=server_owner&source=checkup");
    expect(container.textContent).toContain("Your next route to compare");
    expect(container.textContent).not.toMatch(/planning indicator|\b63\b|0 to 100/i);
    expect(container.textContent).toContain("Edit answers");
    expect(container.textContent).toContain("Start again");
  });

  it("starts nurture only after explicit opt-in and a successful capture", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await completeVipRoute();

    const email = container.querySelector<HTMLInputElement>('input[type="email"]');
    const consent = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    const form = email?.closest("form");
    expect(email).toBeTruthy();
    expect(consent).toBeTruthy();
    expect(form).toBeTruthy();

    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setValue?.call(email, "builder@example.test");
      email?.dispatchEvent(new Event("input", { bubbles: true }));
      consent?.click();
    });
    await act(async () => form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      email: "builder@example.test",
      marketingConsent: true,
      leadMagnet: "server-checkup",
    });
    expect(trackEvent).toHaveBeenCalledWith("quiz_lead_submit", expect.objectContaining({
      route: "vip",
      marketing_consent: true,
    }));
  });
});
