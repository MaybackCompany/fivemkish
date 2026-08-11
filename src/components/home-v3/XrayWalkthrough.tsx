"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { trackEvent } from "@/lib/analytics";
import type { HomeV3Availability } from "./types";
import type { XrayWalkthroughStep } from "./walkthrough-steps";
import { XrayOfferCta } from "./XrayOfferCta";

interface XrayWalkthroughProps {
  headline: string;
  steps: readonly XrayWalkthroughStep[];
  stepLabels: readonly string[];
  availability: HomeV3Availability;
  primary: string;
  fullNextStep: string;
  sample?: { href: string; label: string };
}

export function XrayWalkthrough({
  headline,
  steps,
  stepLabels,
  availability,
  primary,
  fullNextStep,
  sample,
}: XrayWalkthroughProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const viewed = useRef(new Set<string>());
  const active = steps[activeIndex];

  useEffect(() => {
    if (!active || viewed.current.has(active.id)) return;
    viewed.current.add(active.id);
    trackEvent("xray_walkthrough_step", { step: active.id });
  }, [active]);

  function moveTo(index: number) {
    const next = (index + steps.length) % steps.length;
    setActiveIndex(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <section className="bg-secondary/50 px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-3xl font-display text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {headline}
        </h2>
        <div className="mt-10 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div role="tablist" aria-orientation="vertical" className="grid gap-2">
            {steps.map((step, index) => (
              <button
                key={step.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={`xray-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-controls={`xray-panel-${step.id}`}
                tabIndex={index === activeIndex ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
                    event.preventDefault();
                    moveTo(activeIndex + 1);
                  } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
                    event.preventDefault();
                    moveTo(activeIndex - 1);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    moveTo(0);
                  } else if (event.key === "End") {
                    event.preventDefault();
                    moveTo(steps.length - 1);
                  }
                }}
                className={`rounded-xl border px-5 py-4 text-left transition-colors ${
                  index === activeIndex
                    ? "border-accent bg-card text-foreground"
                    : "border-border bg-background/60 text-muted-foreground hover:border-foreground/25"
                }`}
              >
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                  {stepLabels[index]}
                </span>
                <span className="mt-1 block text-sm font-semibold">{step.title}</span>
              </button>
            ))}
          </div>

          <div className="min-h-[320px] rounded-2xl border border-border bg-card p-6 md:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                id={`xray-panel-${active.id}`}
                role="tabpanel"
                aria-labelledby={`xray-tab-${active.id}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }}
              >
                <h3 className="font-display text-2xl font-semibold text-foreground">{active.title}</h3>
                <div className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
                  {active.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
                {active.media && (
                  <figure className="mt-6">
                    <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-border bg-secondary">
                      <Image
                        src={active.media.src}
                        alt={active.media.alt}
                        fill
                        sizes="(min-width: 1024px) 50vw, 100vw"
                        className="object-cover"
                      />
                    </div>
                    {active.media.annotations?.length ? (
                      <figcaption className="mt-3 space-y-1 text-xs text-muted-foreground">
                        {active.media.annotations.map((annotation) => (
                          <span key={annotation} className="block">{annotation}</span>
                        ))}
                      </figcaption>
                    ) : null}
                  </figure>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start gap-4">
          {sample && (
            <Link
              href={sample.href}
              className="text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:text-accent"
            >
              {sample.label}
            </Link>
          )}
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            {availability.capacityCopy}
          </p>
          {availability.slotStatus.full ? (
            <Link
              href={availability.checkupHref}
              className="text-sm font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-accent"
            >
              {fullNextStep}
            </Link>
          ) : (
            <XrayOfferCta
              href={availability.checkoutHref}
              label={primary}
              remaining={availability.slotStatus.remaining}
              source="home-v3-walkthrough"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            />
          )}
        </div>
      </div>
    </section>
  );
}

