// @vitest-environment jsdom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

vi.mock("@/components/Navbar", () => ({
  Navbar: () => <nav aria-label="Member navigation" />,
}));

vi.mock("@/components/brand/FiveMCoachLogo", () => ({
  FiveMCoachLogo: ({ variant }: { variant?: string }) => (
    <span data-approved-logo={variant ?? "horizontal"} />
  ),
}));

import { MemberFooter } from "@/components/MemberFooter";
import { MemberShell } from "./MemberShell";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("member application shell", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(ui: ReactNode): Promise<void> {
    await act(async () => {
      root.render(ui);
      await Promise.resolve();
    });
  }

  it("applies the scoped V3 member boundary without adding a footer", async () => {
    await render(
      <MemberShell>
        <main id="main-content">Member content</main>
      </MemberShell>,
    );

    const shell = container.querySelector("[data-surface='app']");
    expect(shell?.classList.contains("fcm-member-scope")).toBe(true);
    expect(shell?.classList.contains("member-shell")).toBe(true);
    expect(container.querySelector("nav[aria-label='Member navigation']")).not.toBeNull();
    expect(container.textContent).toContain("Member content");
    expect(container.querySelector("footer")).toBeNull();
  });

  it("keeps the retained footer compact, legal-only, and FiveMCoach branded", async () => {
    await render(<MemberFooter />);

    expect(container.querySelector("[data-approved-logo='mark']")).not.toBeNull();
    expect(container.querySelector("nav[aria-label='Member legal links']")).not.toBeNull();
    expect(container.querySelector("a[href='/terms']")).not.toBeNull();
    expect(container.querySelector("a[href='/privacy']")).not.toBeNull();
    expect(container.querySelector("a[href='/refund']")).not.toBeNull();
    expect(container.textContent).not.toContain("Quasar");
    expect(container.textContent).not.toContain("Stripe");
    expect(container.textContent).not.toContain("PayPal");
  });

  it("maps member typography, focus, dark mode, and motion to scoped tokens", () => {
    const foundation = readFileSync(
      join(process.cwd(), "src/styles/brand-foundation.css"),
      "utf8",
    );
    const appSurface = readFileSync(
      join(process.cwd(), "src/styles/app-surface.css"),
      "utf8",
    );

    expect(foundation).toContain(".fcm-member-scope");
    expect(foundation).toContain("--fcm-canvas: #ffffff");
    expect(foundation).toContain("--fcm-canvas: #0c0a09");
    expect(foundation).toContain("--font-roobert: var(--fcm-font-heading)");
    expect(foundation).toContain("--font-inter: var(--fcm-font-body)");
    expect(appSurface).toContain(":where(.fcm-member-scope, .member-shell)");
    expect(appSurface).toContain(":focus-visible");
    expect(appSurface).toContain("prefers-reduced-motion: reduce");
  });
});
