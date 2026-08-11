"use client";
/* ===== Landing client effects (single mounted island) =====
   Holds the only client-side effects the landing needs so that LandingV2 and its
   presentational sections can stay Server Components:

   1. Scroll reveal — the existing IntersectionObserver that toggles `.reveal`
      into view (unchanged behaviour, moved out of LandingV2).
   2. Animation controller — cuts main-thread style/paint from the page's many
      infinite animations (logo/testimonial/team marquees, live pulses) WITHOUT
      disabling them. Motion still runs for everyone while visible (the
      motion-for-everyone lock); we only pause a section's animations while it is
      well outside the viewport, and pause everything while the tab is hidden.
      CSS in landing-v2.css keys off `[data-offscreen]` / `[data-tab-hidden]`. */
import { useEffect } from "react";
import { useRevealOnScroll } from "./utils";

export function LandingEffects() {
  useRevealOnScroll();

  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lv2-root");
    if (!root) return;

    // Tab visibility: pause every landing animation while the tab is hidden.
    const onVis = () => {
      if (document.hidden) root.setAttribute("data-tab-hidden", "");
      else root.removeAttribute("data-tab-hidden");
    };
    document.addEventListener("visibilitychange", onVis);
    onVis();

    // Per-section offscreen pause. Generous 300px margin so a section resumes
    // just before it scrolls into view (no visible stutter), while everything a
    // screen away — including at first load — sits paused.
    let io: IntersectionObserver | null = null;
    let mo: MutationObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            const el = e.target as HTMLElement;
            if (e.isIntersecting) el.removeAttribute("data-offscreen");
            else el.setAttribute("data-offscreen", "");
          });
        },
        { rootMargin: "300px 0px 300px 0px" },
      );
      const observed = new WeakSet<Element>();
      const scan = () =>
        document.querySelectorAll<HTMLElement>("#main-content > *").forEach((el) => {
          if (!observed.has(el)) {
            observed.add(el);
            io!.observe(el);
          }
        });
      scan();
      // Sections mounted later (dynamic imports) get observed too.
      mo = new MutationObserver(scan);
      mo.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io?.disconnect();
      mo?.disconnect();
    };
  }, []);

  return null;
}

export default LandingEffects;

