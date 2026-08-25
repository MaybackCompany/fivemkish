"use client";

import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics";
import { CommandCenter } from "./CommandCenter";

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section id="top" className="hero-section">
      <div className="spotlight" aria-hidden="true" />
      <div className="bg-grid" aria-hidden="true" />

      <div className="wrap">
        <div className="hero-grid">
          <div className="hero-left">
            <p className="hero-audience">{t("audience")}</p>
            <h1 className="hero-h1">
              {t("h1lead")} {" "}
              <span className="hero-accent">{t("h1accent")}</span>
            </h1>
            <p className="hero-sub">{t("sub")}</p>

            <div className="hero-cta">
              <a
                href="#pricing"
                className="hero-primary"
                onClick={(event) => {
                  event.preventDefault();
                  trackEvent("hero_primary_cta_click", { target: "pricing" });
                  const navOffset = 84;
                  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  let attempts = 0;
                  const align = (smooth: boolean) => {
                    const pricing = document.getElementById("pricing");
                    if (!pricing) {
                      if (attempts++ < 40) window.setTimeout(() => align(smooth), 100);
                      return;
                    }
                    const top = Math.max(
                      0,
                      window.scrollY + pricing.getBoundingClientRect().top - navOffset,
                    );
                    window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
                  };
                  align(!reduceMotion);
                  if (!reduceMotion) window.setTimeout(() => align(false), 650);
                }}
              >
                {t("cta")}
              </a>
            </div>

            <p className="hero-provenance">{t("provenance")}</p>
          </div>

          <div className="hero-right">
            <CommandCenter />
          </div>
        </div>
      </div>

      <style>{`
        .hero-section {
          position: relative;
          overflow: hidden;
          padding: 78px 0 62px;
        }

        .hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          align-items: center;
          justify-items: center;
          gap: 36px;
        }

        .hero-left {
          display: flex;
          width: 100%;
          max-width: 660px;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }

        .hero-audience {
          margin: 0 0 14px;
          color: var(--accent);
          font-family: var(--font-mono);
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .hero-h1 {
          max-width: 20ch;
          margin: 0;
          color: var(--text);
          font-family: var(--font-display);
          font-size: clamp(36px, 4.25vw, 56px);
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.04;
          text-wrap: balance;
        }

        .hero-accent {
          color: var(--accent);
        }

        .hero-sub {
          max-width: 58ch;
          margin: 18px 0 0;
          color: var(--text-mute);
          font-size: clamp(16px, 1.4vw, 18px);
          line-height: 1.6;
          text-wrap: pretty;
        }

        .hero-cta {
          display: flex;
          margin-top: 24px;
        }

        .hero-primary {
          display: inline-flex;
          min-height: 48px;
          align-items: center;
          justify-content: center;
          border-radius: var(--r-pill);
          background: var(--accent);
          box-shadow: var(--shadow-glow);
          color: var(--accent-ink);
          font-family: var(--font-display);
          font-size: 16px;
          font-weight: 700;
          padding: 13px 28px;
          text-decoration: none;
          transition: background-color var(--dur-tap) ease, transform var(--dur-tap) ease;
        }

        .hero-primary:hover {
          background: var(--accent-hover);
          transform: translateY(-1px);
        }

        .hero-primary:focus-visible {
          outline: 2px solid var(--accent);
          outline-offset: 3px;
        }

        .hero-provenance {
          margin: 16px 0 0;
          color: var(--text-dim);
          font-family: var(--font-mono);
          font-size: 11.5px;
          line-height: 1.5;
        }

        .hero-right {
          position: relative;
          width: 100%;
          max-width: 540px;
        }

        @media (min-width: 1024px) {
          .hero-grid {
            grid-template-columns: minmax(0, 1.03fr) minmax(440px, 0.97fr);
            gap: 52px;
          }

          .hero-left {
            align-items: flex-start;
            text-align: left;
          }

          .hero-h1,
          .hero-sub {
            margin-left: 0;
            margin-right: 0;
          }

          .hero-right {
            justify-self: end;
          }
        }

        @media (max-width: 768px) {
          .hero-section {
            padding: 68px 0 48px;
          }

          .hero-grid {
            gap: 30px;
          }

          .hero-h1 {
            max-width: 20ch;
          }

          .hero-primary {
            width: min(100%, 320px);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-primary {
            transition: none;
          }

          .hero-primary:hover {
            transform: none;
          }
        }
      `}</style>
    </section>
  );
}

export default Hero;
