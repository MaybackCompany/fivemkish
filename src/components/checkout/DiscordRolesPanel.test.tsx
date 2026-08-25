// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DiscordRolesPanel } from "./DiscordRolesPanel";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("DiscordRolesPanel partial assignment", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    container = document.createElement("div");
    root = createRoot(container);
    fetchMock
      .mockReset()
      .mockResolvedValueOnce({ json: async () => ({ claimed: false, hasDiscord: true }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ assigned: ["member"], failed: ["tier"] }),
      });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it("routes an incomplete role assignment to review without inventing a response SLA", async () => {
    await act(async () => {
      root.render(<DiscordRolesPanel tierName="VIP" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    const claim = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Get my roles",
    );
    expect(claim).toBeDefined();
    await act(async () => {
      claim?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/open a ticket.+review/i);
    expect(container.textContent).not.toMatch(/fix it in minutes|within minutes/i);
  });
});
