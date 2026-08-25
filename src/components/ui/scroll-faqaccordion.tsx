"use client";

import * as React from "react";
import { useGSAP } from "@gsap/react";
import * as Accordion from "@radix-ui/react-accordion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Minus, Plus } from "@/components/icons";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import styles from "./scroll-faqaccordion.module.css";

export interface ScrollFAQItem {
  id: string;
  question: string;
  answer: string;
}

interface ScrollFAQAccordionProps {
  data: readonly ScrollFAQItem[];
  eyebrow: string;
  title: string;
  description: string;
  contactLabel?: string;
  contactHref?: string;
  titleId?: string;
  className?: string;
  questionClassName?: string;
  answerClassName?: string;
  onOpenChange?: (id: string) => void;
}

export default function ScrollFAQAccordion({
  data,
  eyebrow,
  title,
  description,
  contactLabel,
  contactHref,
  titleId,
  className,
  questionClassName,
  answerClassName,
  onOpenChange,
}: ScrollFAQAccordionProps) {
  const [openItem, setOpenItem] = React.useState(data[0]?.id ?? "");
  const shouldReduceMotion = usePrefersReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const dataKey = data.map((item) => item.id).join("|");

  const selectItem = React.useCallback(
    (id: string) => {
      setOpenItem(id);
      if (id) onOpenChange?.(id);
    },
    [onOpenChange],
  );

  useGSAP(
    () => {
      if (!containerRef.current || !panelRef.current || data.length < 2) return;

      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();

      media.add("(min-width: 768px) and (min-height: 900px) and (prefers-reduced-motion: no-preference)", () => {
        const progress = { item: 0 };
        let previousIndex = 0;

        const tween = gsap.to(progress, {
          item: data.length - 1,
          ease: "none",
          onUpdate: () => {
            const index = Math.min(data.length - 1, Math.max(0, Math.round(progress.item)));
            if (index === previousIndex) return;

            previousIndex = index;
            selectItem(data[index].id);
          },
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "bottom bottom",
            pin: panelRef.current,
            pinSpacing: false,
            scrub: 0.3,
            invalidateOnRefresh: true,
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
        };
      });

      return () => media.revert();
    },
    { dependencies: [dataKey, selectItem], scope: containerRef, revertOnUpdate: true },
  );

  React.useEffect(() => {
    if (data.length === 0) {
      setOpenItem("");
      return;
    }

    if (!data.some((item) => item.id === openItem)) setOpenItem(data[0].id);
  }, [data, dataKey, openItem]);

  return (
    <div ref={containerRef} className={cn("relative", styles.scrollRegion, className)}>
      <div ref={panelRef} className={cn("flex items-center py-16", styles.scrollPanel)}>
        <div className="mx-auto w-full max-w-[1090px] px-5 sm:px-8">
          <header className="mx-auto mb-10 max-w-3xl text-center md:mb-12">
            <p className="mb-3 font-[family-name:var(--font-inter)] text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-cyan-edge)]">
              {eyebrow}
            </p>
            <h2
              id={titleId}
              className="font-[family-name:var(--font-roobert)] text-[clamp(2.25rem,5vw,3.5rem)] font-normal leading-[0.98] tracking-[-0.045em] text-[var(--color-ink-black)]"
            >
              {title}
            </h2>
            <p className="mx-auto mt-5 max-w-2xl font-[family-name:var(--font-inter)] text-base leading-7 text-[var(--color-warm-gray)] md:text-lg">
              {description}
            </p>
            {contactLabel && contactHref ? (
              <a
                href={contactHref}
                className="mt-5 inline-flex min-h-11 items-center rounded-full px-2 font-[family-name:var(--font-inter)] text-sm font-semibold text-[var(--color-cyan-edge)] underline decoration-[var(--color-sky-wash)] decoration-2 underline-offset-4 outline-none transition-colors duration-150 hover:text-[var(--color-ink-black)] focus-visible:ring-2 focus-visible:ring-[var(--color-cyan-signal)] focus-visible:ring-offset-2"
              >
                {contactLabel}
              </a>
            ) : null}
          </header>

          <div className="mx-auto max-w-4xl rounded-[10px] border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-3 shadow-[0_4px_16px_rgba(12,10,9,0.045)] sm:p-5 md:p-6">
            <Accordion.Root
              type="single"
              collapsible
              value={openItem}
              onValueChange={selectItem}
              className="space-y-2"
            >
              {data.map((item, index) => {
                const isOpen = openItem === item.id;

                return (
                  <Accordion.Item
                    value={item.id}
                    key={item.id}
                    className={cn(
                      "overflow-hidden rounded-[10px] border transition-colors duration-150",
                      isOpen
                        ? "border-[var(--color-cyan-edge)] bg-[color-mix(in_srgb,var(--color-sky-wash)_28%,white)]"
                        : "border-[var(--color-stone-border)] bg-[var(--color-pure-white)]",
                    )}
                  >
                    <Accordion.Header>
                      <Accordion.Trigger
                        className={cn(
                          "group flex min-h-14 w-full items-center gap-4 px-4 py-3 text-left font-[family-name:var(--font-inter)] text-base font-medium leading-6 text-[var(--color-ink-black)] outline-none transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--color-stone-canvas)_75%,white)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-cyan-signal)] sm:px-5",
                          questionClassName,
                        )}
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--color-stone-border)] bg-[var(--color-stone-canvas)] font-mono text-[11px] tabular-nums text-[var(--color-warm-gray)]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="flex-1">{item.question}</span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-150",
                            isOpen
                              ? "border-[var(--color-cyan-edge)] bg-[var(--color-cyan-signal)] text-[var(--color-ink-black)]"
                              : "border-[var(--color-stone-border)] text-[var(--color-warm-gray)]",
                          )}
                        >
                          {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                        </span>
                      </Accordion.Trigger>
                    </Accordion.Header>

                    <Accordion.Content forceMount asChild>
                      <motion.div
                        initial={false}
                        animate={isOpen ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <p
                          className={cn(
                            "border-t border-[color-mix(in_srgb,var(--color-cyan-edge)_28%,transparent)] px-4 py-4 pl-[4.75rem] font-[family-name:var(--font-inter)] text-[15px] leading-6 text-[var(--color-warm-gray)] sm:px-5 sm:pl-[5.25rem]",
                            answerClassName,
                          )}
                        >
                          {item.answer}
                        </p>
                      </motion.div>
                    </Accordion.Content>
                  </Accordion.Item>
                );
              })}
            </Accordion.Root>
          </div>
        </div>
      </div>
    </div>
  );
}
