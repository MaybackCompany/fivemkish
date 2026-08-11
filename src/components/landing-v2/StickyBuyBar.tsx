"use client";
/* Persistent landing CTA. Slides up once the hero has scrolled away and hides
   again over the pricing section (so it never competes with the plans the user
   is already looking at). Bottom-center pill, single primary action. Mounted
   inside .lv2-root so it inherits the landing tokens. */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics";

const SHOW_AFTER_PX = 720; // ~past the hero fold

export function StickyBuyBar() {
  const t = useTranslations("stickyBuyBar");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let raf = 0;
    const compute = () => {
      raf = 0;
      const pricing = document.getElementById("pricing");
      // Hide once pricing nears view and for everything below it (footer).
      const pricingNear = pricing
        ? pricing.getBoundingClientRect().top < window.innerHeight * 0.85
        : false;
      setVisible(window.scrollY > SHOW_AFTER_PX && !pricingNear);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={`sbb${visible ? " is-on" : ""}`} aria-hidden={!visible}>
      <div className="sbb__inner">
        <span className="sbb__txt">{t("headline")}</span>
        <a
          className="sbb__cta"
          href="#get-plan"
          tabIndex={visible ? 0 : -1}
          onClick={() => trackEvent("sticky_cta_click", { target: "get-plan" })}
        >
          {t("cta")}
        </a>
      </div>

      <style>{`
        .sbb {
          position: fixed; left: 50%; bottom: 18px; z-index: 55;
          transform: translate(-50%, 140%); opacity: 0; pointer-events: none;
          transition: transform var(--dur-reveal) cubic-bezier(.16,1,.3,1), opacity var(--dur-ui) ease;
        }
        .sbb.is-on { transform: translate(-50%, 0); opacity: 1; pointer-events: auto; }
        .sbb__inner {
          display: flex; align-items: center; gap: 14px;
          padding: 8px 8px 8px 18px; border-radius: var(--r-pill);
          background: color-mix(in oklab, var(--surface) 92%, #000);
          border: 1px solid color-mix(in oklab, var(--accent) 22%, var(--border));
          box-shadow: var(--shadow-lift);
        }
        .sbb__txt {
          font-family: var(--font-display); font-weight: 600; font-size: 13.5px;
          color: var(--text); white-space: nowrap;
        }
        .sbb__cta {
          display: inline-flex; align-items: center; padding: 9px 18px; border-radius: var(--r-pill);
          background: var(--accent); color: var(--accent-ink);
          font-family: var(--font-display); font-weight: 700; font-size: 13.5px; text-decoration: none;
          transition: background-color var(--dur-tap) ease, transform var(--dur-tap) ease;
        }
        .sbb__cta:hover { background: var(--accent-hover); transform: translateY(-1px); }
        .sbb__cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        /* Desktop only: below 768px the full-width mobile CTA bar (md:hidden in
           LandingV2) already covers this, so suppress the pill to avoid two. */
        @media (max-width: 767px) {
          .sbb { display: none; }
        }
        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </div>
  );
}

export default StickyBuyBar;

