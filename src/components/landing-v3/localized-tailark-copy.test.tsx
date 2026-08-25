// @vitest-environment jsdom

import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import DescriptionListSeven from "@/components/description-list-7";
import ExpandableFeatures from "@/components/expandable-features-7";
import FeaturesTwo from "@/components/features-2";
import HowItWorksSeven from "@/components/how-it-works-7";
import StatsSix from "@/components/stats-6";

vi.mock("next/image", () => ({
  default: ({ alt = "", fill, sizes, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & {
    fill?: boolean;
    sizes?: string;
  }) => {
    void fill;
    void sizes;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt={alt} {...props} />
    );
  },
}));

vi.mock("motion/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("motion/react")>();
  return { ...actual, useReducedMotion: () => true };
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

const messages = {
  landingV3: {
    immediateProof: {
      aria: "TEST immediate proof aria",
      body: "TEST immediate proof body",
      pathsValue: "TEST paths value",
      pathsLabel: "TEST paths label",
      levelsValue: "TEST levels value",
      levelsLabel: "TEST levels label",
    },
    supportLevels: {
      title: "TEST support title",
      body: "TEST support body",
      membership: { title: "TEST membership", body: "TEST membership body" },
      vip: { title: "TEST VIP", body: "TEST VIP body" },
      enterprise: { title: "TEST enterprise", body: "TEST enterprise body" },
      scene: {
        learningPath: "TEST learning path",
        foundations: "TEST foundations",
        courseAccess: "TEST course access",
        lessons: "TEST lessons",
        community: "TEST community",
        builders: "TEST builders",
        connected: "TEST connected",
        sessionTime: "TEST session time",
        sessionStarted: "TEST session started",
        membersJoined: "TEST members joined",
        feedbackTime: "TEST feedback time",
        feedbackDelivered: "TEST feedback delivered",
        implementationScope: "TEST implementation scope",
        scopeAccessDelivery: "TEST scope access delivery",
        defined: "TEST defined",
      },
    },
    method: {
      eyebrow: "TEST method eyebrow",
      title: "TEST method title",
      body: "TEST method body",
      choose: { title: "TEST choose title", body: "TEST choose body" },
      apply: { title: "TEST apply title", body: "TEST apply body" },
      scene: {
        coach: "TEST coach",
        message: "TEST message",
        nextActions: "TEST next actions",
        build: "TEST build",
        buildBody: "TEST build body",
        validate: "TEST validate",
        validateBody: "TEST validate body",
      },
    },
    journey: {
      title: "TEST journey title",
      tabs: {
        server: { label: "TEST server tab", title: "TEST server title", body: "TEST server body", cta: "TEST server CTA" },
        developer: { label: "TEST developer tab", title: "TEST developer title", body: "TEST developer body", cta: "TEST developer CTA" },
        support: { label: "TEST support tab", title: "TEST journey support title", body: "TEST journey support body", cta: "TEST support CTA" },
      },
      aiPersona: { copy: "TEST AI persona", name: "TEST AI name", role: "TEST AI role" },
    },
    trust: {
      aria: "TEST trust aria",
      items: {
        operator: { title: "TEST operator", body: "TEST operator body" },
        billing: { title: "TEST billing", body: "TEST billing body" },
        support: { title: "TEST trust support", body: "TEST trust support body" },
        implementation: { title: "TEST implementation", body: "TEST implementation body" },
        ai: { title: "TEST trust AI", body: "TEST trust AI body" },
        outcomes: { title: "TEST outcomes", body: "TEST outcomes body" },
      },
    },
  },
};

function render(component: React.ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages}>
      {component}
    </NextIntlClientProvider>,
  );
}

describe("localized Tailark landing copy", () => {
  it("renders the immediate proof, support levels, method, and trust copy from messages", () => {
    const html = [
      render(<StatsSix />),
      render(<HowItWorksSeven />),
      render(<FeaturesTwo />),
      render(<DescriptionListSeven />),
    ].join("\n");

    expect(html).toContain("TEST immediate proof body");
    expect(html).toContain('aria-label="TEST immediate proof aria"');
    expect(html).toContain("TEST support title");
    expect(html).toContain("TEST session time");
    expect(html).toContain("TEST feedback time");
    expect(html).toContain("TEST method title");
    expect(html).toContain("TEST operator body");
    expect(html).toContain('aria-label="TEST trust aria"');
  });

  it("uses the localized three-tab journey without linking support to the unavailable tour", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
      .IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(
        <NextIntlClientProvider locale="en" messages={messages}>
          <ExpandableFeatures />
        </NextIntlClientProvider>,
      );
    });

    const tabs = [...container.querySelectorAll<HTMLButtonElement>("button[data-state]")];
    act(() => tabs[2].dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const html = container.innerHTML;
    const supportLink = [...container.querySelectorAll<HTMLAnchorElement>("a")]
      .find((link) => link.textContent?.includes("TEST support CTA"));

    expect(html).toContain("TEST server tab");
    expect(html).toContain("TEST developer tab");
    expect(html).toContain("TEST support tab");
    expect(supportLink?.getAttribute("href")).toBe("/checkup");
    expect(html).not.toContain("#tour");

    act(() => root.unmount());
  });
});
