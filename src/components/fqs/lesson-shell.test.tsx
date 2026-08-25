// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));
vi.mock("@/components/fqs/fresh-badge", () => ({ FreshBadge: () => <span>Fresh</span> }));
vi.mock("@/components/fqs/ai-copy", () => ({ LessonAiCopy: () => null }));
vi.mock("@/components/fqs/fqs-base", () => ({ useFqsBase: () => "/school" }));

import { LessonShell, updateLessonProgress } from "./lesson-shell";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const common = {
  slug: "lesson-two",
  trackId: "server-owner",
  trackLetter: "A",
  trackTitle: "Server Owner",
  modules: [{ num: "01", title: "Start", lessons: [{ slug: "lesson-two", title: "Lesson two", tier: "core" as const }] }],
  moduleNum: "01",
  moduleTitle: "Start",
  toc: [],
  children: <p>Lesson content</p>,
};

describe("FiveM School lesson ending", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    document.getElementById("fqs-toast")?.remove();
  });

  async function render(prev: { slug: string; title: string } | null, next: { slug: string; title: string } | null) {
    await act(async () => {
      root.render(<LessonShell {...common} prev={prev} next={next} />);
      await Promise.resolve();
    });
  }

  it("renders first, middle, and last lesson controls without placeholders", async () => {
    await render(null, { slug: "lesson-three", title: "Lesson three" });
    expect(container.querySelector(".lesson-end-prev")).toBeNull();
    expect(container.querySelector(".lesson-end-next")?.textContent).toContain("Lesson three");

    await render({ slug: "lesson-one", title: "Lesson one" }, { slug: "lesson-three", title: "Lesson three" });
    expect(container.querySelector(".lesson-end-prev")?.textContent).toContain("Lesson one");
    expect(container.querySelector(".lesson-end-next")?.textContent).toContain("Lesson three");

    await render({ slug: "lesson-one", title: "Lesson one" }, null);
    expect(container.querySelector(".lesson-end-prev")?.textContent).toContain("Lesson one");
    expect(container.querySelector(".lesson-end-next")).toBeNull();
  });

  it("uses one completion control that marks and undoes progress", async () => {
    await render(null, null);
    const button = container.querySelector<HTMLButtonElement>(".lesson-end-toggle")!;
    await act(async () => button.click());
    expect(JSON.parse(localStorage.getItem("fqs-progress") || "{}")).toEqual({ "lesson-two": true });
    expect(button.textContent).toBe("Undo completion");

    await act(async () => button.click());
    expect(JSON.parse(localStorage.getItem("fqs-progress") || "{}")).toEqual({});
    expect(button.textContent).toBe("Mark complete");
  });

  it("updates progress without leaving false entries", () => {
    expect(updateLessonProgress({}, "lesson-two", true)).toEqual({ "lesson-two": true });
    expect(updateLessonProgress({ "lesson-two": true }, "lesson-two", false)).toEqual({});
  });
});
