"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

const SHOW_AFTER_PX = 600; // past the mobile hero fold

/**
 * Persistent mobile CTA (md:hidden). Mobile counterpart to StickyBuyBar: it
 * appears after the hero, then HIDES over the quiz (#get-plan) and pricing
 * (#pricing) sections — and everything below pricing — so it never overlaps
 * their own CTAs or sits over the on-screen keyboard on the quiz form. The old
 * version was unconditionally fixed to the bottom and covered those CTAs.
 */
export function MobileStickyCTA() {
  // Same label as the desktop bar this mirrors — one key, never two spellings.
  const t = useTranslations("stickyBuyBar");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let raf = 0;
    const compute = () => {
      raf = 0;
      const vh = window.innerHeight;
      const pricing = document.getElementById("pricing");
      const getPlan = document.getElementById("get-plan");
      // Hide once pricing nears view and for everything below it (footer).
      const pricingNear = pricing ? pricing.getBoundingClientRect().top < vh * 0.85 : false;
      // Hide while the quiz section is in view so the bar can't cover its CTAs.
      const getPlanInView = getPlan
        ? getPlan.getBoundingClientRect().top < vh * 0.85 && getPlan.getBoundingClientRect().bottom > vh * 0.15
        : false;
      setVisible(window.scrollY > SHOW_AFTER_PX && !pricingNear && !getPlanInView);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    // frontend-design-engineer-ignore raw-scroll-listener -- passive + rAF-throttled + cleaned up below; setVisible bails on unchanged boolean. Same pattern as StickyBuyBar.
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <a
      href="#get-plan"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={
        "md:hidden fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none " +
        (visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0")
      }
      style={{
        background: "var(--accent)",
        color: "var(--accent-fg, #fff)",
        paddingBottom: "calc(0.875rem + env(safe-area-inset-bottom))",
        boxShadow: "0 -8px 24px -12px rgba(0,0,0,0.45)",
      }}
    >
      {t("cta")}
    </a>
  );
}

export default MobileStickyCTA;

