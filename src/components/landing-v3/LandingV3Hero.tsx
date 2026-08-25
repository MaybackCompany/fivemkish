"use client";

import { ArrowRight } from "@/components/icons";
import { useLocale, useTranslations } from "next-intl";
import { motion, useScroll, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { localizedPath } from "@/lib/member-navigation";

export function LandingV3Hero() {
  const t = useTranslations("landingV3.hero");
  const locale = useLocale();
  const [shouldReduceMotion, setShouldReduceMotion] = useState(false);
  const { scrollY } = useScroll();
  const backgroundY = useTransform(scrollY, [0, 520], [0, -160], { clamp: false });
  const title = t("title");
  const titleParts = title.split(/(next|alone\.?)/gi);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setShouldReduceMotion(query.matches);
    updatePreference();
    query.addEventListener("change", updatePreference);
    return () => query.removeEventListener("change", updatePreference);
  }, []);

  return (
    <section id="top" className="lv3-hero lv3-hero--tailark" aria-labelledby="lv3-hero-title">
      <motion.div
        className="lv3-hero__backdrop"
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { y: backgroundY }}
      >
        <div className="lv3-hero__clouds lv3-hero__clouds--light" />
        <div className="lv3-hero__night">
          <span className="lv3-hero__stars lv3-hero__stars--far" />
          <span className="lv3-hero__stars lv3-hero__stars--near" />
          <span className="lv3-hero__comet lv3-hero__comet--one" />
          <span className="lv3-hero__comet lv3-hero__comet--two" />
        </div>
      </motion.div>
      <div className="wrap lv3-hero__grid lv3-hero__tailark-content">
        <div className="lv3-hero__copy">
          <p className="lv3-eyebrow">{t("eyebrow")}</p>
          <h1 id="lv3-hero-title" className="hero-h1">
            {titleParts.map((part, index) => /^(next|alone\.?)$/i.test(part) ? (
              <motion.span
                key={`${part}-${index}`}
                className="lv3-hero__highlight"
                initial={false}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                transition={{ delay: 0.72, duration: 0.86, ease: [0.16, 1, 0.3, 1] }}
              >
                {part}
              </motion.span>
            ) : part)}
          </h1>
          <p className="hero-sub">{t("body")}</p>
          <div className="lv3-actions">
            <a href={localizedPath(locale, "/checkup")} className="lv3-button lv3-button--primary" onClick={() => trackEvent("landing_v3_hero_primary_click", { target: "checkup" })}>
              {t("primary")}
            </a>
            <a href="#pricing" className="lv3-button lv3-button--secondary" onClick={() => trackEvent("landing_v3_hero_pricing_click", { target: "pricing" })}>
              <ArrowRight aria-hidden="true" />{t("secondary")}
            </a>
          </div>
          <p className="lv3-hero__micro">{t("micro")}</p>
        </div>
      </div>
    </section>
  );
}
