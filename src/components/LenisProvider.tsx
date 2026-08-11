"use client";
// Site-wide smooth (momentum) scrolling via Lenis. Mounted once in the root
// layout. Deliberately OFF when it would hurt more than help:
//   - coarse pointer (touch / mobile)  -> native scroll (mobile inertia is
//     already good; Lenis on touch feels laggy and fights the address bar)
//
// This is also the SINGLE owner of in-page anchor scrolling (#pricing etc.).
// It used to share that job with landing-v2's useAnchorCorrection; the two
// fought over the same click, and Lenis (which re-asserts its target every
// frame) always won with a ONE-SHOT measurement. On the landing page every
// section is content-visibility:auto, so a target's real Y only firms up as the
// sections above it render — a one-shot scroll lands SHORT, on the section above
// the cards (the "click Pricing, land on the bonus bento" bug). So the anchor
// scroll here RE-AIMS until the target Y stops moving.
import { useEffect } from "react";
import Lenis from "lenis";

const NAV_OFFSET = 88; // clearance for the fixed nav

export function LenisProvider() {
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    // Smooth scroll for ALL users (product decision: animate even under the OS
    // reduce-motion preference). Still OFF on coarse/touch pointers — native
    // mobile inertia is better and Lenis fights the mobile address bar. Anchor
    // re-aiming still runs on coarse pointers, just through native scrollTo.
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    let lenis: Lenis | null = null;
    let rafId = 0;
    if (!coarse) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      const raf = (time: number) => {
        lenis!.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    }

    // --- Content-visibility-robust anchor scroll ------------------------------
    let settleTimer = 0;
    let settleRO: ResizeObserver | null = null;
    let stopGesture: (() => void) | null = null;

    const targetY = (el: HTMLElement) =>
      Math.max(0, window.scrollY + el.getBoundingClientRect().top - NAV_OFFSET);

    const snap = (el: HTMLElement) => {
      const y = targetY(el);
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };

    const endSettle = () => {
      window.clearTimeout(settleTimer);
      settleRO?.disconnect();
      settleRO = null;
      stopGesture?.();
      stopGesture = null;
    };

    // After the initial glide, sections above the target can finish rendering
    // (content-visibility, images, reveals) and push it DOWN. Re-aim on any body
    // resize, and poll until the target Y holds for 3 checks (~330ms). Bounded
    // (~3.3s) and canceled by any real user gesture so it never traps the scroll.
    const startSettle = (el: HTMLElement) => {
      endSettle();
      let interrupted = false;
      const onGesture = () => { interrupted = true; endSettle(); };
      const GESTURES = ["wheel", "touchstart", "keydown"] as const;
      GESTURES.forEach((g) => window.addEventListener(g, onGesture, { passive: true }));
      stopGesture = () => GESTURES.forEach((g) => window.removeEventListener(g, onGesture));

      settleRO = new ResizeObserver(() => { if (!interrupted) snap(el); });
      settleRO.observe(document.body);

      let stable = 0;
      let last = Number.NaN;
      let tries = 30;
      const poll = () => {
        if (interrupted) return;
        const y = targetY(el);
        if (Math.abs(y - window.scrollY) > 2) snap(el);
        stable = Math.abs(y - last) <= 2 ? stable + 1 : 0;
        last = y;
        if (stable < 3 && tries-- > 0) settleTimer = window.setTimeout(poll, 110);
        else endSettle();
      };
      settleTimer = window.setTimeout(poll, 120);
    };

    const scrollToEl = (el: HTMLElement) => {
      // Initial smooth glide toward the current estimate; settle corrects it.
      if (lenis) lenis.scrollTo(targetY(el), { force: true });
      else window.scrollTo({ top: targetY(el), behavior: "smooth" });
      startSettle(el);
    };

    const elForHash = (hash: string): HTMLElement | null => {
      if (!hash || hash.length < 2) return null;
      try {
        return document.querySelector(hash) as HTMLElement | null;
      } catch {
        return null; // invalid selector
      }
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      const hash = anchor?.getAttribute("href");
      if (!hash) return;
      const el = elForHash(hash);
      if (!el) return;
      e.preventDefault();
      window.history.replaceState(null, "", hash);
      scrollToEl(el);
    };

    const onHash = () => {
      const el = elForHash(window.location.hash);
      if (el) scrollToEl(el);
    };

    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);
    // Direct load with a hash (/en#pricing): wait a frame for first layout, then
    // glide + settle to the (still-resolving) target.
    let initRaf = 0;
    if (window.location.hash) {
      initRaf = requestAnimationFrame(() => {
        const el = elForHash(window.location.hash);
        if (el) scrollToEl(el);
      });
    }

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(initRaf);
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHash);
      endSettle();
      lenis?.destroy();
    };
  }, []);

  return null;
}

export default LenisProvider;

