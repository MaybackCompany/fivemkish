// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("next-intl", () => ({ useLocale: () => "en" }));
vi.mock("@/components/brand/FiveMCoachLogo", () => ({
  FiveMCoachLogo: () => <span>FiveMCoach</span>,
}));
vi.mock("@/components/CalEmbed", () => ({
  CalBookButton: ({ children, ...props }: React.ComponentProps<"button">) => (
    <button type="button" {...props}>{children}</button>
  ),
  VipCallBookButton: ({ children, ...props }: React.ComponentProps<"button">) => (
    <button type="button" {...props}>{children}</button>
  ),
}));

import OnboardingClient from "./OnboardingClient";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const quota = {
  eligible: false,
  limit: 0,
  used: 0,
  remaining: 0,
  resetAt: "2026-09-01T00:00:00.000Z",
};

let container: HTMLDivElement;
let root: Root;

function button(label: string): HTMLButtonElement {
  const match = [...container.querySelectorAll("button")].find(
    (element) => element.textContent?.trim().includes(label),
  );
  if (!match) throw new Error(`Missing button: ${label}`);
  return match;
}

async function click(element: Element) {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

beforeEach(() => {
  mocks.push.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("onboarding wizard persistence", () => {
  it("preselects, saves an edit, and saves a later edit again", async () => {
    const request = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", request);
    await act(async () => root.render(
      <OnboardingClient
        isEnterprise={false}
        vipCallQuota={quota}
        initialPath="developer"
        initialPathPersisted
      />,
    ));

    await click(button("Get started"));
    expect(button("Build FiveM resources").getAttribute("aria-pressed")).toBe("true");

    await click(button("Improve a Tebex product"));
    await click(button("Continue"));
    expect(request).toHaveBeenLastCalledWith("/api/user/path", expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ path: "tebex_seller" }),
    }));

    await click(button("Back"));
    await click(button("Improve an existing server"));
    await click(button("Continue"));
    expect(request).toHaveBeenLastCalledWith("/api/user/path", expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ path: "existing_server" }),
    }));
  });

  it("stays retryable when completion fails and navigates only after success", async () => {
    let completionStatus = 503;
    const request = vi.fn(async (input: string) => {
      if (input === "/api/user/onboarding-complete") {
        return new Response(
          JSON.stringify(
            completionStatus === 200
              ? { onboardingCompletedAt: "2026-08-21" }
              : { error: "Could not persist onboarding" },
          ),
          { status: completionStatus },
        );
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", request);
    await act(async () => root.render(
      <OnboardingClient
        isEnterprise={false}
        vipCallQuota={quota}
        initialPath="server_owner"
        initialPathPersisted
      />,
    ));

    await click(button("Get started"));
    await click(button("Continue"));
    await click(button("Not sure yet"));
    const track = container.querySelector('a[target="_blank"]');
    if (!track) throw new Error("Missing first track action");
    await click(track);
    await click(button("Continue"));

    await click(button("Skip and finish"));
    expect(container.textContent).toContain("Could not persist onboarding");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(button("Skip and finish").disabled).toBe(false);

    completionStatus = 200;
    await click(button("Skip and finish"));
    expect(mocks.push).toHaveBeenCalledWith("/dashboard");
  });
});
