"use client";
/* ===== Proof strip, four stat blocks directly under the hero =====
   Establishes Quasar legitimacy before the visitor scrolls into the
   mechanism. Short by design; the testimonial section carries the rest.
   Values SSR as static text (never a pre-hydration 0), then swap to the
   shared Counter so the brand's strongest numbers count up into view. */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Users, Package, Server, Award, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { MotionIcon, type MotionMode } from "@/components/icons/hover/MotionIcon";
import { Counter } from "./utils";
import { InlineAction } from "./InlineAction";

type Stat = { value: number; suffix: string; labelKey: string; icon: LucideIcon; motion: MotionMode };
const STATS: Stat[] = [
  // 30,000+ is the canonical community figure in the entity model (DECISIONS
  // 2026-07-23) and on /company-information, which this strip links to as its
  // source. It read 31,000+ here, contradicting the page it cites.
  { value: 30000, suffix: "+", labelKey: "communityMembers", icon: Users, motion: "pulse" },
  { value: 60000, suffix: "+", labelKey: "scriptsSold", icon: Package, motion: "bounce" },
  { value: 2000, suffix: "+", labelKey: "serversLaunched", icon: Server, motion: "scale" },
  { value: 6, suffix: "x", labelKey: "tebexLegendsAwards", icon: Award, motion: "pulse" },
];

export function ProofStrip() {
  const t = useTranslations("proofStrip");

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section aria-label={t("sectionAriaLabel")} className="proofstrip">
      <div className="wrap">
        <p className="ps-lead">
          {t("lead")}
        </p>
        <dl className="ps-grid">
          {STATS.map((s) => {
            const Ico = s.icon;
            return (
              <div key={s.labelKey} className="ps-cell group">
                <span className="ps-ico" aria-hidden="true"><MotionIcon icon={Ico} motion={s.motion} /></span>
                <dd className="ps-value">
                  {mounted ? (
                    <Counter to={s.value} suffix={s.suffix} />
                  ) : (
                    `${s.value.toLocaleString("en-US")}${s.suffix}`
                  )}
                </dd>
                <dt className="ps-label">{t(s.labelKey)}</dt>
              </div>
            );
          })}
        </dl>
        {/* Attribution: these are Quasar Store's first-party metrics. Link to the
            /company-information page where each is stated with its sources so the
            claim is corroborated on-page (E-E-A-T / citability). */}
        <p className="ps-src">
          {t("metricsFrom")}{" "}
          {/* i18n Link locale-prefixes by itself — a localizedPath() href here
              double-prefixed to /en/en/... and 307'd into the sign-in wall. */}
          <InlineAction as={Link} href="/company-information">
            {t("seeFactsAndSources")}
          </InlineAction>
          .
        </p>
      </div>

      <style>{`
        .proofstrip { padding: 34px 0 10px; }
        .ps-src {
          text-align: center; color: var(--text-dim); font-size: 11.5px;
          font-family: var(--font-mono); letter-spacing: 0; margin: 14px 0 0;
        }
        .ps-lead {
          text-align: center; color: var(--text-dim); font-size: 13px;
          font-family: var(--font-mono); letter-spacing: 0; margin: 0 0 18px;
        }
        .ps-grid {
          display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin: 0;
        }
        /* Premium bento cell: soft top-down surface gradient, accent top hairline,
           lift + accent ring on hover. */
        .ps-cell {
          position: relative; overflow: hidden;
          display: flex; flex-direction: column; align-items: center; gap: 0;
          border: 1px solid var(--border-strong); border-radius: var(--r-lg);
          background: linear-gradient(180deg,
            color-mix(in oklab, var(--surface) 94%, transparent),
            color-mix(in oklab, var(--surface) 62%, transparent));
          padding: 16px 12px 14px; text-align: center;
          box-shadow: var(--shadow-card);
          transition: transform var(--dur-ui) cubic-bezier(.2,.7,.2,1), border-color var(--dur-ui) ease, box-shadow var(--dur-ui) ease;
        }
        .ps-cell::before {
          content: ""; position: absolute; inset: 0 0 auto; height: 1px;
          background: linear-gradient(90deg, transparent,
            color-mix(in oklab, var(--accent) 55%, transparent), transparent);
          opacity: 0.55;
        }
        .ps-cell:hover {
          transform: translateY(-3px);
          border-color: color-mix(in oklab, var(--accent) 42%, var(--border-strong));
          box-shadow: 0 1px 0 rgba(255,255,255,0.06) inset,
                      0 20px 44px -24px color-mix(in oklab, var(--accent) 50%, rgba(0,0,0,0.85));
        }
        /* Bigger gap between the icon tile and the number per design note. */
        .ps-ico {
          width: 32px; height: 32px; border-radius: var(--r-sm); margin-bottom: 12px;
          display: grid; place-items: center; color: var(--accent);
          background: linear-gradient(180deg,
            color-mix(in oklab, var(--accent) 18%, transparent),
            color-mix(in oklab, var(--accent) 6%, transparent));
          border: 1px solid color-mix(in oklab, var(--accent) 30%, transparent);
        }
        .ps-ico svg { width: 16px; height: 16px; stroke-width: 2; }
        .ps-value {
          margin: 0 0 3px; font-family: var(--font-display); font-weight: 700;
          font-size: 23px; letter-spacing: -0.01em; color: var(--text); line-height: 1.05;
        }
        .ps-label { font-size: 11.5px; color: var(--text-mute); }
        @media (max-width: 768px) {
          .ps-grid { grid-template-columns: repeat(2, 1fr); }
          .ps-value { font-size: 23px; }
        }
      `}</style>
    </section>
  );
}

export default ProofStrip;

