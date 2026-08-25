import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
    usePathname: () => "/admin/blog/editor/statistics-article",
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/blog/editor/statistics-article",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/blog-qa", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/blog-qa")>();
  return {
    ...actual,
    runQaChecks: vi.fn(() => [
      { id: "qa", label: "QA passes", level: "hard", pass: true, hint: "" },
    ]),
    canPublish: vi.fn(() => true),
  };
});

import EditorView from "./EditorView";
import { EMPTY_ARTICLE } from "./editor-model";

describe("Editor statistics publication state", () => {
  it("disables publish and schedule with the shared contract reason", () => {
    const html = renderToStaticMarkup(
      <EditorView
        initial={{
          ...EMPTY_ARTICLE,
          id: "statistics-article",
          slug: "fivem-server-statistics",
          title: "FiveM server statistics",
          scheduledAt: "2099-01-01T00:00:00.000Z",
        }}
      />,
    );
    const publishButton = html.match(/<button[^>]*>Publish<\/button>/)?.[0] ?? "";
    const scheduleButton = html.match(/<button[^>]*>Schedule<\/button>/)?.[0] ?? "";

    expect(publishButton).toContain("disabled");
    expect(scheduleButton).toContain("disabled");
    expect(publishButton).toMatch(/title="[^"]*Statistics/i);
    expect(scheduleButton).toMatch(/title="[^"]*Statistics/i);
  });
});
