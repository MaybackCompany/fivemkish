"use client";

import { useEffect } from "react";

// Number-ticker enhancement (design: Magic-UI number ticker on stat callouts).
// Progressive enhancement only: the server already prints the final number, so
// no-JS and reduced-motion readers see the correct value with no animation.
// On capable clients we count each stat up from zero the first time it scrolls
// into view, preserving any prefix ($, ~) and suffix (%, k, x, /mo).
//
// Renders nothing; it just wires effects to the already-rendered article DOM.

const STAT_SELECTOR = ".blog-os .blk-fact .big, .blog-os .article-body .bx-stat-value";
const DURATION_MS = 1100;

interface ParsedStat {
  prefix: string;
  value: number;
  decimals: number;
  suffix: string;
}

function parseStat(text: string): ParsedStat | null {
  const m = text.match(/^(\D*?)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const raw = m[2].replace(/,/g, "");
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  const dot = raw.indexOf(".");
  const decimals = dot === -1 ? 0 : raw.length - dot - 1;
  return { prefix: m[1], value, decimals, suffix: m[3] };
}

function format(stat: ParsedStat, current: number): string {
  const n = current.toLocaleString(undefined, {
    minimumFractionDigits: stat.decimals,
    maximumFractionDigits: stat.decimals,
  });
  return `${stat.prefix}${n}${stat.suffix}`;
}

export function StatTicker() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const nodes = Array.from(document.querySelectorAll<HTMLElement>(STAT_SELECTOR));
    const cleanups: Array<() => void> = [];

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          const stat = parseStat((el.textContent ?? "").trim());
          if (!stat) continue;

          el.dataset.ticking = "true";
          let raf = 0;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / DURATION_MS);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = format(stat, stat.value * eased);
            if (p < 1) {
              raf = requestAnimationFrame(tick);
            } else {
              el.textContent = format(stat, stat.value);
            }
          };
          raf = requestAnimationFrame(tick);
          cleanups.push(() => cancelAnimationFrame(raf));
        }
      },
      { threshold: 0.6 },
    );

    nodes.forEach((n) => io.observe(n));
    return () => {
      io.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}

