"use client";

// Blog OS — statistic with count-up ticker (Editorial). Client component.
// Markup mirrors the design's .blk-stat (.big number + .lab caption). The number
// counts up from 0 to `value` once it scrolls into view (IntersectionObserver),
// then stops. Respects prefers-reduced-motion: shows the final value immediately.
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import type { StatBlock as StatBlockT } from "@/lib/blog-blocks/types";

const DURATION_MS = 1100;

// Visually hidden but available to assistive tech (no new CSS class needed).
const SR_ONLY: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

export default function StatBlock({ block }: { block: StatBlockT }) {
  const { value, prefix = "", suffix = "", decimals = 0, label, animate = true } = block;
  const ref = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState<number>(animate ? 0 : value);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    let start = 0;
    const run = (now: number): void => {
      if (!start) start = now;
      const t = Math.min((now - start) / DURATION_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(run);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          raf = requestAnimationFrame(run);
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [animate, value]);

  const formatted = display.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <div className="blk-stat" ref={ref}>
      <span className="big" aria-hidden="true">
        {prefix}
        {formatted}
        {suffix}
      </span>
      <span className="lab">
        <span style={SR_ONLY}>
          {`${prefix}${value.toLocaleString(undefined, { maximumFractionDigits: decimals })}${suffix}. `}
        </span>
        {label}
      </span>
    </div>
  );
}

