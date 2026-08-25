// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/Navbar", () => ({
  Navbar: ({ flush }: { flush?: boolean }) => (
    <nav aria-label="Member navigation" data-flush={flush ? "true" : "false"} />
  ),
}));

vi.mock("@/components/MemberFooter", () => ({
  MemberFooter: () => <footer aria-label="Member legal and brand information" />,
}));

import { ClassroomForgeShell } from "./ClassroomForgeShell";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("ClassroomForgeShell", () => {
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

  it("uses the member token scope and compact footer for the catalog", async () => {
    await act(async () => {
      root.render(
        <ClassroomForgeShell>
          <p>Catalog</p>
        </ClassroomForgeShell>,
      );
    });

    const shell = container.querySelector("[data-surface='app']");
    expect(shell?.classList.contains("fcm-member-scope")).toBe(true);
    expect(shell?.classList.contains("member-shell")).toBe(true);
    expect(shell?.hasAttribute("data-theme")).toBe(false);
    expect(shell?.classList.contains("dark")).toBe(false);
    expect(container.querySelector("footer")).not.toBeNull();
  });

  it("keeps the fixed lesson player footerless", async () => {
    await act(async () => {
      root.render(
        <ClassroomForgeShell variant="player">
          <p>Lesson player</p>
        </ClassroomForgeShell>,
      );
    });

    expect(container.querySelector("nav")?.getAttribute("data-flush")).toBe("true");
    expect(container.querySelector("footer")).toBeNull();
    expect(container.textContent).toContain("Lesson player");
  });
});
