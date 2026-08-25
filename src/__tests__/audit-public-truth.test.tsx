// @vitest-environment jsdom

import React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuditPage, {
  generateMetadata,
} from "@/app/[locale]/(marketing)/audit/page";
import { AuditForm } from "@/app/[locale]/(marketing)/audit/AuditForm";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

vi.mock("next-intl", () => ({ useLocale: () => "en" }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("public audit identity", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("presents the service as FiveMCoach without a legacy operator claim", async () => {
    const params = Promise.resolve({ locale: "en" });
    const output = `${renderToStaticMarkup(await AuditPage({ params }))}\n${JSON.stringify(
      await generateMetadata({ params }),
    )}`;

    expect(output).toContain("FiveMCoach team");
    expect(output).not.toMatch(/quasar team|by quasar/i);
  });

  it("offers only the approved X-Ray and neutral answer-based routing", async () => {
    const params = Promise.resolve({ locale: "en" });
    const output = `${renderToStaticMarkup(await AuditPage({ params }))}\n${JSON.stringify(
      await generateMetadata({ params }),
    )}`;

    expect(output).toContain("FiveM Server X-Ray");
    expect(output).toContain("/server-xray");
    expect(output).toMatch(/answer-based.+planning heuristic/i);
    expect(output).not.toMatch(
      /Performance Audit|Stack Diagnostics|takes 3 minutes|Most owners|rarely announce|before your players do|personalized recommendation/i,
    );
  });

  it("labels the submitted result as a heuristic rather than a completed audit", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));

    await act(async () => root.render(<AuditForm />));

    for (const choice of [
      "FiveM Server",
      "Server crashes or lag",
      "Just starting",
      "Nothing yet",
    ]) {
      const button = Array.from(container.querySelectorAll("button")).find(
        (candidate) => candidate.textContent?.trim() === choice,
      );
      expect(button, choice).toBeDefined();
      await act(async () => {
        button?.click();
        vi.advanceTimersByTime(200);
      });
    }

    const email = container.querySelector<HTMLInputElement>('#audit-email');
    expect(email).not.toBeNull();
    await act(async () => {
      if (email) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
          email,
          "owner@example.com",
        );
        email.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await act(async () => {
      container.querySelector("form")?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/answer-based routing summary/i);
    expect(container.textContent).toMatch(/planning heuristic/i);
    expect(container.textContent).not.toMatch(/audit complete|personalized recommendation/i);
  });
});
