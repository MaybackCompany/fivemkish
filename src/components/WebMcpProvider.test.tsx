// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WebMcpProvider } from "./WebMcpProvider";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface RegisteredTool {
  name: string;
  description: string;
  execute: (input: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;
}

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  Reflect.deleteProperty(navigator, "modelContext");
});

describe("WebMCP commercial truth", () => {
  it("returns the canonical offer registry without legacy or unsupported proof", async () => {
    const tools = new Map<string, RegisteredTool>();
    Object.defineProperty(navigator, "modelContext", {
      configurable: true,
      value: {
        registerTool: vi.fn((tool: RegisteredTool) => tools.set(tool.name, tool)),
        unregisterTool: vi.fn(),
      },
    });
    const container = document.createElement("div");
    document.body.append(container);
    await act(async () => {
      root = createRoot(container);
      root.render(<WebMcpProvider />);
    });

    const output = (
      await Promise.all([...tools.values()].map(async (tool) => (await tool.execute({})).content[0].text))
    ).join("\n");
    expect(output).toContain("Membership: EUR 49 monthly or EUR 399 yearly");
    expect(output).toContain("VIP: EUR 199 monthly or EUR 1669 yearly");
    expect(output).toContain("Enterprise: qualified implementation");
    expect(output).not.toMatch(/Builder|Elite|formerly FiveM|leading FiveM|60,?000|30,?000|6x|Tebex Legend|Ship It Guarantee/i);
    expect(tools.has("book_intro_call")).toBe(false);
    expect(tools.has("check_enterprise_fit")).toBe(true);
    expect(
      (await tools.get("check_enterprise_fit")!.execute({})).content[0].text,
    ).toContain("https://fivemcoach.com/apply?offer=enterprise");
    expect(tools.get("start_server_checkup")?.description).toMatch(/answer-based planning heuristic/i);
    expect(output).not.toMatch(/cal\.com\/kishi\/fivemaudit|flags what is broken or missing/i);
  });
});
