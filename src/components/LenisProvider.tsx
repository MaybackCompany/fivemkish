"use client";
// Site-wide smooth (momentum) scrolling via Lenis. Mounted once in the root
// layout. Deliberately OFF when it would hurt more than help:
//   - coarse pointer (touch / mobile)  -> native scroll (mobile inertia is
//     already good; Lenis on touch feels laggy and fights the address bar)
//
import { useEffect } from "react";
import Lenis from "lenis";

export function LenisProvider() {
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    // Keep native scrolling for touch and reduced-motion sessions. Lenis is
    // valuable on a precise pointer, but should never override an explicit
    // accessibility preference or fight the mobile address bar.
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    if (!coarse && !reducedMotion) {
      lenis = new Lenis({
        autoRaf: true,
        lerp: 0.14,
        smoothWheel: true,
        wheelMultiplier: 0.85,
        anchors: true,
        stopInertiaOnNavigate: true,
      });
    }

    return () => {
      lenis?.destroy();
    };
  }, []);

  return null;
}

export default LenisProvider;
