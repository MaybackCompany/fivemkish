// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import TestimonialsSection from "./testimonials-5";
import { nextTestimonialId } from "./testimonials-5-rotation";
import { FEATURED_TESTIMONIALS } from "@/data/testimonials";

const motionState = vi.hoisted(() => ({ reduced: false }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const messages = {
  landingV3: {
    testimonials: {
      eyebrow: "TEST member experiences",
      title: "TEST customer stories",
      body: "TEST proof context",
      rating: "TEST 5 out of 5 stars",
      summaries: {
        reem: "TEST Reem summary",
        teelee: "TEST TeeLee summary",
        tom: "TEST Tom summary",
      },
      cta: "TEST customer stories CTA",
    },
  },
};

vi.mock("motion/react", () => ({
  useReducedMotion: () => motionState.reduced,
  motion: {
    span: ({ animate, layout, transition, ...props }: React.HTMLAttributes<HTMLSpanElement> & {
      animate?: unknown;
      layout?: boolean;
      transition?: { duration?: number };
    }) => {
      void animate;
      return (
        <span
          {...props}
          data-layout={String(layout)}
          data-transition-duration={String(transition?.duration)}
        />
      );
    },
  },
}));

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt = "", ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => <img alt={alt} {...props} />,
}));

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  motionState.reduced = false;
  vi.useRealTimers();
});

function renderTestimonials() {
  const container = document.createElement("div");
  document.body.append(container);
  act(() => {
    root = createRoot(container);
    root.render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <TestimonialsSection />
      </NextIntlClientProvider>,
    );
  });
  return container;
}

function activeTab(container: HTMLElement) {
  return container.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.textContent;
}

describe("testimonial rotation", () => {
  it("rotates through the three featured customer stories", () => {
    expect(nextTestimonialId("reem")).toBe("teelee");
    expect(nextTestimonialId("teelee")).toBe("tom");
    expect(nextTestimonialId("tom")).toBe("reem");
  });

  it("rotates automatically and pauses while the tabs are hovered or focused", () => {
    vi.useFakeTimers();
    const container = renderTestimonials();
    const tabs = container.querySelector<HTMLElement>('[aria-label="TEST member experiences"]')!;

    act(() => vi.advanceTimersByTime(8000));
    expect(activeTab(container)).toBe("TeeLee");

    act(() => tabs.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })));
    act(() => vi.advanceTimersByTime(8000));
    expect(activeTab(container)).toBe("TeeLee");

    act(() => tabs.dispatchEvent(new FocusEvent("focusin", { bubbles: true })));
    act(() => vi.advanceTimersByTime(8000));
    expect(activeTab(container)).toBe("TeeLee");
  });

  it("disables automatic and indicator motion when reduced motion is requested", () => {
    vi.useFakeTimers();
    motionState.reduced = true;
    const container = renderTestimonials();

    act(() => vi.advanceTimersByTime(16000));

    expect(activeTab(container)).toBe("Reem");
    const indicator = container.querySelector<HTMLElement>('[data-transition-duration="0"]');
    expect(indicator?.dataset.layout).toBe("false");
  });

  it("keeps the approved three-story Tailark composition with a visible five-star rating", () => {
    vi.useFakeTimers();
    const container = renderTestimonials();
    const stars = [...container.querySelectorAll<SVGElement>("svg.fill-orange-500.stroke-orange-500")];

    expect(stars).toHaveLength(5);
    expect(container.querySelector('[aria-label="TEST 5 out of 5 stars"]')).not.toBeNull();
    expect(container.querySelector('section[aria-label="TEST customer stories"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="TEST member experiences"]')).not.toBeNull();
    expect(container.querySelector<HTMLAnchorElement>('a[href="/customer-stories"]')).not.toBeNull();
    expect(
      [...container.querySelectorAll<HTMLElement>("[data-evidence-id]")].map(
        (story) => story.dataset.evidenceId,
      ),
    ).toEqual(["testimonial-reem", "testimonial-teelee", "testimonial-tom"]);
    expect(container.textContent).toMatch(/ReemExtreme|TeeLee|Tom/);
    for (const [index, story] of FEATURED_TESTIMONIALS.entries()) {
      if (index > 0) {
        act(() => vi.advanceTimersByTime(8000));
      }
      expect(container.textContent).toContain(story.quote);
    }
  });

  it("renders the story summaries and CTA from the active locale", () => {
    const container = renderTestimonials();

    expect(container.textContent).toContain("TEST Reem summary");
    expect(container.textContent).toContain("TEST customer stories CTA");
  });
});
