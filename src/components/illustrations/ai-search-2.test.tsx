// @vitest-environment jsdom
/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */

import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSearch2Illustration } from "./ai-search-2";

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
});

describe("AI search illustration hydration", () => {
  it("keeps reduced-motion server and first client markup aligned", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const errors: unknown[][] = [];
    const error = vi.spyOn(console, "error").mockImplementation((...args) => errors.push(args));
    const container = document.createElement("div");
    container.innerHTML = renderToString(<AiSearch2Illustration />);
    document.body.append(container);

    await act(async () => {
      root = hydrateRoot(container, <AiSearch2Illustration />);
      await Promise.resolve();
    });

    expect(errors.flat().join(" ")).not.toMatch(/hydration|didn't match|server rendered html/i);
    error.mockRestore();
  });
});
