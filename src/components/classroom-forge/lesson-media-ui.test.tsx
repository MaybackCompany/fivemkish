// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentList } from "./AttachmentList";
import { CodePanel } from "./CodePanel";
import { EmbedPanel } from "./EmbedPanel";
import { LearningNotes } from "./LearningNotes";
import { LessonMedia } from "./LessonMedia";
import { PdfPanel } from "./PdfPanel";
import { FloatingVideoProvider } from "./useFloatingVideo";

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: () => ({
    destroy: vi.fn(),
    promise: Promise.resolve({
      numPages: 1,
      cleanup: vi.fn(),
      getPage: async () => ({
        getViewport: () => ({ width: 600, height: 800 }),
        render: () => ({ cancel: vi.fn(), promise: Promise.resolve() }),
      }),
    }),
  }),
}));

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

function render(element: React.ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  act(() => {
    root = createRoot(container);
    root.render(element);
  });
  return container;
}

describe("classroom lesson media and learning surfaces", () => {
  it("keeps native video controls, stable playback, and a recoverable error state", () => {
    const container = render(
      <FloatingVideoProvider>
        <LessonMedia title="Lua events" videoAssetId="asset-1" />
      </FloatingVideoProvider>,
    );
    const video = container.querySelector("video");
    expect(video?.getAttribute("src")).toBe("/api/classroom/media/asset-1");
    expect(video?.controls).toBe(true);
    expect(video?.playsInline).toBe(true);
    act(() => video?.dispatchEvent(new Event("error")));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("could not load");
    expect(container.textContent).toContain("Retry");
  });

  it("sandboxes valid embeds and rejects executable URLs", () => {
    const container = render(<EmbedPanel title="Reference" embedUrl="https://docs.fivem.net/docs/" />);
    const frame = container.querySelector("iframe");
    expect(frame?.allowFullscreen).toBe(true);
    expect(frame?.getAttribute("sandbox")).toContain("allow-scripts");
    expect(container.querySelector('a[target="_blank"]')?.getAttribute("rel")).toBe("noopener noreferrer");

    act(() => root?.render(<EmbedPanel title="Unsafe" embedUrl="javascript:alert(1)" />));
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.textContent).toContain("public HTTPS website URL");
  });

  it("keeps PDF navigation and fullscreen keyboard controls available", async () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });
    const container = render(<PdfPanel title="Guide" pdfUrl="/docs/guide.pdf" />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const fullscreen = container.querySelector<HTMLButtonElement>('[aria-label="Fullscreen PDF viewer"]');
    expect(fullscreen).not.toBeNull();
    act(() => fullscreen?.click());
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[aria-label="PDF page navigation"]')).not.toBeNull();
  });

  it("renders code, transcript notes, and downloadable attachments without hiding context", () => {
    const container = render(
      <>
        <CodePanel language="lua" code="RegisterNetEvent('inventory:open')" />
        <LearningNotes values={{ description: "Why it matters", summary: "Key idea", sop: "Validate input", transcript: "Spoken transcript" }} />
        <AttachmentList attachments={[{ id: "file-1", name: "checklist.pdf", url: "https://cdn.fivemcoach.com/checklist.pdf", mimeType: "application/pdf", size: 2048 }]} />
      </>,
    );
    expect(container.querySelector('[aria-label="lua code lesson"]')?.textContent).toContain("RegisterNetEvent");
    expect(container.textContent).toContain("Spoken transcript");
    const attachment = container.querySelector<HTMLAnchorElement>('a[href="https://cdn.fivemcoach.com/checklist.pdf"]');
    expect(attachment?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(container.textContent).toContain("2 KB · Open file");
  });
});
