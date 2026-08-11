"use client";
/* ===== Final CTA, decisive close =====
   One headline, one body line, one diagnostic action. */
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";

export function FinalCTA() {
  const t = useTranslations("finalCta");
  return (
    <section id="final-cta" style={{ contentVisibility: "auto", containIntrinsicSize: "0 360px" }}>
      <div className="wrap">
        <div className="fc-card reveal">
          <span className="t-eyebrow" style={{ marginBottom: 12 }}><span className="dot" /> {t("eyebrow")}</span>
          <h2 className="fc-h t-display">{t("heading")}</h2>
          <p className="fc-p">{t("body")}</p>
          <div className="fc-ctas">
            <a
              href="#get-plan"
              className="fc-cta"
              onClick={() => trackEvent("final_cta_click", { target: "get-plan" })}
            >
              {t("primaryCta")}
            </a>
            {/* i18n Link locale-prefixes by itself — localizedPath() here
                double-prefixed to /en/en/checkup (broken on prod). */}
            <Link
              href="/checkup"
              prefetch
              className="fc-cta fc-cta--ghost"
              onClick={() => trackEvent("final_cta_click", { target: "checkup" })}
            >
              {t("secondaryCta")}
            </Link>
          </div>
          <p className="fc-micro">{t("micro")}</p>
        </div>
      </div>

      <style>{`
        #final-cta { padding: 30px 0 80px; }
        .fc-card {
          text-align: center; border: 1px solid var(--accent-line); border-radius: var(--r-2xl);
          background:
            radial-gradient(600px 200px at 50% 0%, var(--accent-ghost), transparent 70%),
            color-mix(in oklab, var(--surface) 85%, transparent);
          padding: 56px 28px;
        }
        .fc-h {
          margin: 0; font-family: var(--font-display); font-weight: 700;
          font-size: clamp(26px, 3.4vw, 40px); letter-spacing: -0.02em; color: var(--text);
        }
        .fc-p { max-width: 560px; margin: 14px auto 0; font-size: 15px; line-height: 1.6; color: var(--text-mute); }
        .fc-ctas { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 26px; }
        .fc-cta {
          display: inline-flex; align-items: center; padding: 13px 26px; border-radius: var(--r-pill);
          background: var(--accent); color: var(--accent-ink); text-decoration: none;
          font-family: var(--font-display); font-weight: 700; font-size: 15px;
          transition: transform var(--dur-tap) ease, background-color var(--dur-tap) ease;
        }
        .fc-cta:hover { transform: translateY(-1px); background: var(--accent-hover); }
        .fc-cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .fc-cta--ghost { background: transparent; border: 1px solid var(--border-strong); color: var(--text); }
        .fc-cta--ghost:hover { background: var(--surface-2); border-color: var(--accent-line); }
        .fc-micro { margin: 14px 0 0; font-size: 12px; color: var(--text-dim); font-family: var(--font-mono); letter-spacing: 0; }
      `}</style>
    </section>
  );
}

export default FinalCTA;

