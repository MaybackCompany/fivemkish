// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Block } from "@/lib/blog-blocks/types";
import { BlockRenderer } from "./BlockRenderer";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
  };
});

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
  };
});

const TARGETS = [
  {
    key: "withheld",
    href: "/blog/fivem-server-hardware-requirements-by-player-count",
  },
  { key: "static", href: "/blog/best-fivem-anticheat-2026" },
  { key: "dynamic", href: "/blog/reviewed-dynamic-guide" },
  { key: "non-blog", href: "/plans" },
] as const;

function blocksForTarget(key: string, href: string): Block[] {
  return [
    {
      id: `paragraph-${key}`,
      type: "p",
      html: `<a href="${href}">paragraph-${key}</a>`,
    },
    {
      id: `products-${key}`,
      type: "productcards",
      items: [{ title: `product-${key}`, href }],
    },
    {
      id: `banner-${key}`,
      type: "banner",
      text: `banner-text-${key}`,
      label: `banner-link-${key}`,
      href,
    },
    {
      id: `sticky-${key}`,
      type: "stickycta",
      hook: `sticky-hook-${key}`,
      label: `sticky-link-${key}`,
      href,
    },
    {
      id: `exit-${key}`,
      type: "exitintent",
      title: `exit-title-${key}`,
      label: `exit-link-${key}`,
      href,
    },
    {
      id: `case-${key}`,
      type: "casestudy",
      result: `case-result-${key}`,
      label: `case-link-${key}`,
      href,
    },
  ];
}

describe("public stored-block article links", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    window.sessionStorage.clear();
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("gates every authored link-bearing block while preserving allowed links and labels", async () => {
    const blocks: Block[] = [
      ...TARGETS.flatMap(({ key, href }) => blocksForTarget(key, href)),
      {
        id: "related-links",
        type: "related",
        slugs: [
          "fivem-server-hardware-requirements-by-player-count",
          "best-fivem-anticheat-2026",
          "reviewed-dynamic-guide",
        ],
      },
      { id: "toc", type: "toc", title: "Article sections" },
      { id: "section", type: "h2", text: "Visible section" },
    ];

    await act(async () => {
      root.render(
        <BlockRenderer
          blocks={blocks}
          approvedDynamicSlugs={new Set(["reviewed-dynamic-guide"])}
        />,
      );
    });
    await act(async () => {
      document.dispatchEvent(
        new MouseEvent("mouseout", { bubbles: true, clientY: -1 }),
      );
    });

    expect(
      container.querySelectorAll(
        'a[href="/blog/fivem-server-hardware-requirements-by-player-count"]',
      ),
    ).toHaveLength(0);
    for (const label of [
      "paragraph-withheld",
      "product-withheld",
      "banner-link-withheld",
      "sticky-link-withheld",
      "exit-link-withheld",
      "case-link-withheld",
    ]) {
      expect(container.textContent).toContain(label);
    }

    for (const href of [
      "/blog/best-fivem-anticheat-2026",
      "/blog/reviewed-dynamic-guide",
      "/plans",
    ]) {
      expect(container.querySelector(`a[href="${href}"]`)).not.toBeNull();
    }
    expect(container.querySelector('a[href="#section"]')).not.toBeNull();
  });
});
