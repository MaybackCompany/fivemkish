// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/en/admin/clients" }));
const viewport = vi.hoisted(() => ({ mobile: false }));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

vi.mock("@/components/brand/FiveMCoachLogo", () => ({
  FiveMCoachLogo: ({ variant }: { variant?: string }) => (
    <span data-approved-logo={variant ?? "horizontal"} />
  ),
}));

vi.mock("@/lib/theme-flags", () => ({ fqsThemeClass: () => "" }));
vi.mock("./CommandPalette", () => ({
  default: ({ open }: { open: boolean }) => open ? <div role="dialog">Palette</div> : null,
}));

import AdminShell from "./AdminShell";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("AdminShell", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    viewport.mobile = false;
    route.pathname = "/en/admin/clients";
    window.localStorage.clear();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => ({
        matches: viewport.mobile,
        media: "(max-width: 960px)",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function renderShell(): Promise<void> {
    await act(async () => {
      root.render(
        <AdminShell user={{ name: "Alex Smith", image: null, role: "Owner" }}>
          <p>Admin content</p>
        </AdminShell>,
      );
      await Promise.resolve();
    });
  }

  it("keeps the established navigation and marks the current admin destination", async () => {
    await renderShell();

    expect(container.querySelectorAll("[data-approved-logo='mark']")).toHaveLength(2);
    expect(container.querySelector("a[aria-current='page']")?.textContent).toContain("Clients");
    expect(container.textContent).toContain("Admin workspace");
    expect(container.textContent).not.toContain("by Quasar");
    expect(container.querySelector("footer")).toBeNull();
    expect(container.querySelector("aside")?.hasAttribute("inert")).toBe(false);
  });

  it("maps admin chrome to the V3 stone, soot, and cyan token aliases", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/crm-admin.css"), "utf8");

    expect(css).toContain("--c-bg:        var(--color-soot, #1C1917)");
    expect(css).toContain("--c-bg:        var(--color-stone-canvas, #FFFFFF)");
    expect(css).toContain("--c-accent:    var(--color-cyan-signal, #3BA6F1)");
    expect(css).toContain(":focus-visible");
    expect(css).not.toContain("Whop-grade reskin");
  });

  it("contains mobile focus, closes on Escape, and restores focus to the menu button", async () => {
    viewport.mobile = true;
    await renderShell();

    const sidebar = container.querySelector("aside");
    const menuButton = container.querySelector<HTMLButtonElement>("button[aria-controls='crmx-side']");
    expect(sidebar?.getAttribute("aria-hidden")).toBe("true");
    expect(sidebar?.hasAttribute("inert")).toBe(true);

    await act(async () => menuButton?.click());
    await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

    expect(sidebar?.getAttribute("aria-modal")).toBe("true");
    expect(sidebar?.hasAttribute("inert")).toBe(false);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close navigation");

    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

    expect(sidebar?.getAttribute("aria-hidden")).toBe("true");
    expect(sidebar?.hasAttribute("inert")).toBe(true);
    expect(document.activeElement).toBe(menuButton);
  });
});
