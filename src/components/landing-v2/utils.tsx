"use client";
/* ===== Shared hooks + utils ===== */
import { useCallback, useEffect, useRef, useState } from "react";
import { NumberTicker } from "@/components/ui/number-ticker";

export function useTheme(): [string, () => void] {
  const [theme, setTheme] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const t = window.localStorage.getItem("quasar-theme");
      if (t === "light" || t === "dark") return t;
    }
    return "dark";
  });
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { window.localStorage.setItem("quasar-theme", theme); } catch {}
  }, [theme]);
  const toggle = useCallback(() => setTheme(t => t === "dark" ? "light" : "dark"), []);
  return [theme, toggle];
}

export function useCountUp(target: number, opts: { duration?: number; decimals?: number } = {}): [React.RefObject<HTMLSpanElement | null>, number | string] {
  const { duration = 1200, decimals = 0 } = opts;
  const ref = useRef<HTMLSpanElement | null>(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setVal(target * eased);
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        io.disconnect();
      });
    }, { threshold: 0.3 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target, duration]);
  return [ref, decimals === 0 ? Math.round(val) : Number(val.toFixed(decimals))];
}

interface CounterProps { to: number; suffix?: string; format?: (v: number | string) => string }

export function Counter({ to, suffix = "" }: CounterProps) {
  // Magic UI NumberTicker drives the count-up (comma-grouped en-US by default,
  // matching every call site's `toLocaleString` format). `format` kept on the
  // prop type for back-compat but no longer needed.
  return (
    <>
      <NumberTicker value={to} />
      {suffix}
    </>
  );
}

export function useRevealOnScroll() {
  useEffect(() => {
    // Every landing section is a STATIC import (see LandingV2.tsx), so there is
    // no lazy-chunk hydration race to wait out, and this effect already runs
    // AFTER hydration. Set up the observer on the next frame so reveal targets
    // become visible immediately. The old idle/load deferral (up to 800ms) left
    // every below-fold section at opacity:0 on a client navigation, which read
    // as a skeleton flash on every redirect into the page.
    let teardown: (() => void) | null = null;
    const raf = window.requestAnimationFrame(() => {
      teardown = setupReveal();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      teardown?.();
    };
  }, []);
}

function setupReveal(): () => void {
  // Reveal via a data-attribute toggle (CSS targets `.reveal[data-rin]`).
  const reveal = (el: Element) => el.setAttribute("data-rin", "");

  // No IO support → show everything immediately (never hide content).
  if (typeof IntersectionObserver === "undefined") {
    document.querySelectorAll(".reveal").forEach(reveal);
    return () => {};
  }

    // Small bottom margin only: a large negative margin creates a dead-zone
    // where bottom-of-page elements can never cross the threshold and stay
    // invisible forever.
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            reveal(e.target);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );

    const observed = new WeakSet<Element>();
    const scan = () =>
      document.querySelectorAll(".reveal:not([data-rin])").forEach((el) => {
        if (!observed.has(el)) {
          observed.add(el);
          io.observe(el);
        }
      });
    scan();

    // Catch reveal nodes mounted later by dynamic() imports, without this
    // they would never be observed and would stay invisible.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
}

