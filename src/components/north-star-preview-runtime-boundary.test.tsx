// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/" }));
const consent = vi.hoisted(() => ({
  choice: null as "accepted" | "rejected" | null,
  listeners: new Set<(choice: "accepted" | "rejected") => void>(),
  setConsent: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
}));

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => route.pathname,
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));

vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-session-provider>{children}</div>
  ),
}));

vi.mock("@/lib/consent", () => ({
  getConsent: () => consent.choice,
  hasAnalyticsConsent: () => consent.choice === "accepted",
  onConsentChange: (listener: (choice: "accepted" | "rejected") => void) => {
    consent.listeners.add(listener);
    return () => consent.listeners.delete(listener);
  },
  setConsent: consent.setConsent,
}));

import { CookieConsent } from "@/components/CookieConsent";
import { FirstTouch } from "@/components/FirstTouch";
import { PastDueBanner } from "@/components/billing/PastDueBanner";
import { AuthSessionProvider } from "@/providers/AuthSessionProvider";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("north-star preview inherited runtime boundaries", () => {
  let container: HTMLDivElement;
  let root: Root | undefined;
  const fetchMock = vi.fn();
  const storageValues = new Map<string, string>();
  const storage = {
    clear: () => storageValues.clear(),
    getItem: (key: string) => storageValues.get(key) ?? null,
    removeItem: (key: string) => storageValues.delete(key),
    setItem: (key: string, value: string) => storageValues.set(key, value),
  };

  beforeEach(() => {
    storage.clear();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: storage,
    });
    vi.stubGlobal("localStorage", storage);
    document.cookie = "qu_ft=; Max-Age=0; Path=/";
    document.cookie = "qu_ref=; Max-Age=0; Path=/";
    document.cookie = "authjs.session-token=preview-test; Path=/";
    consent.choice = null;
    consent.listeners.clear();
    consent.setConsent.mockReset();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ pastDue: false }),
    });
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) await act(async () => root?.unmount());
    root = undefined;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function renderInheritedGlobals(): Promise<void> {
    await act(async () => {
      root?.render(
        <AuthSessionProvider>
          <FirstTouch />
          <PastDueBanner />
          <CookieConsent />
          <span>preview content</span>
        </AuthSessionProvider>,
      );
      await Promise.resolve();
    });
  }

  async function choose(choice: "accepted" | "rejected"): Promise<void> {
    consent.choice = choice;
    await act(async () => {
      for (const listener of consent.listeners) listener(choice);
      await Promise.resolve();
    });
  }

  it("does not load auth, billing, consent, or attribution behavior in the preview", async () => {
    route.pathname = "/de/admin/north-star/pricing";
    window.history.replaceState({}, "", "/de/admin/north-star/pricing?utm_source=internal");

    await renderInheritedGlobals();

    expect(container.querySelector("[data-session-provider]")).toBeNull();
    expect(container.querySelector('[role="region"]')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem("qu_ft")).toBeNull();
    expect(document.cookie).not.toContain("qu_ft=");
    expect(container.textContent).toContain("preview content");
  });

  it("waits for consent before storing public attribution, then clears it on revocation", async () => {
    route.pathname = "/pricing";
    window.history.replaceState({}, "", "/pricing?utm_source=campaign&ref=member-code");

    await renderInheritedGlobals();

    expect(container.querySelector("[data-session-provider]")).not.toBeNull();
    expect(container.querySelector('[role="region"]')).not.toBeNull();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/me/billing-alert");
    expect(localStorage.getItem("qu_ft")).toBeNull();
    expect(document.cookie).not.toContain("qu_ft=");
    expect(document.cookie).not.toContain("qu_ref=");

    await choose("accepted");

    expect(localStorage.getItem("qu_ft")).not.toBeNull();
    expect(document.cookie).toContain("qu_ft=");
    expect(document.cookie).toContain("qu_ref=member-code");

    await choose("rejected");

    expect(localStorage.getItem("qu_ft")).toBeNull();
    expect(document.cookie).not.toContain("qu_ft=");
    expect(document.cookie).not.toContain("qu_ref=");
  });

  it("expires attribution cookies when local storage removal is blocked", async () => {
    route.pathname = "/pricing";
    consent.choice = "rejected";
    document.cookie = "qu_ft=stored-touch; Path=/";
    document.cookie = "qu_ref=stored-referral; Path=/";
    vi.spyOn(storage, "removeItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    await renderInheritedGlobals();

    expect(document.cookie).not.toContain("qu_ft=");
    expect(document.cookie).not.toContain("qu_ref=");
  });
});
