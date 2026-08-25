"use client";

import {
  BookOpenCheck,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Compass,
  MessageCircleMore,
  RefreshCcw,
  Rocket,
  Search,
  ShieldAlert,
  Target,
  UserRound,
} from "@/components/icons";
import { type CSSProperties, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion, useInView } from "motion/react";
import { trackEvent } from "@/lib/analytics";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { localizedPath } from "@/lib/member-navigation";

const UNCERTAIN_ACTIONS = [
  { key: "search", Icon: Search },
  { key: "ask", Icon: UserRound },
  { key: "try", Icon: CircleHelp },
] as const;

const GUIDED_ACTIONS = [
  { key: "direction", Icon: Target },
  { key: "context", Icon: MessageCircleMore },
  { key: "build", Icon: BookOpenCheck },
] as const;

const GUIDED_MILESTONES = [
  { key: "direction", Icon: Compass, x: 5.77, y: 80 },
  { key: "context", Icon: MessageCircleMore, x: 41.92, y: 57.27 },
  { key: "playbook", Icon: BookOpenCheck, x: 76.54, y: 25 },
  { key: "launch", Icon: Rocket, x: 94.62, y: 8.18 },
] as const;

const UNCERTAIN_OUTCOMES = [
  { key: "slow", Icon: Clock3 },
  { key: "risky", Icon: ShieldAlert },
  { key: "repeat", Icon: RefreshCcw },
] as const;

const GUIDED_OUTCOMES = [
  { key: "clarity", Icon: Compass },
  { key: "supported", Icon: CheckCircle2 },
  { key: "progress", Icon: Rocket },
] as const;

function ComparisonRoute({ guided }: { guided: boolean }) {
  const route = guided
    ? "M30 176 C110 168 155 145 218 126 C282 106 340 78 398 55 C442 38 472 25 492 18"
    : "M28 72 C78 12 126 120 86 160 C58 190 150 196 178 130 C205 66 143 28 226 36 C304 43 248 174 318 183 C384 191 346 70 414 64 C474 59 508 125 458 161";

  return (
    <div className={`lv3-momentum-chart ${guided ? "lv3-momentum-chart--guided" : "lv3-momentum-chart--uncertain"}`} aria-hidden="true">
      <svg viewBox="0 0 520 220" preserveAspectRatio="none">
        {guided ? (
          <>
            <g className="lv3-momentum-chart__grid">
              <path d="M24 186 H496" />
              <path d="M24 142 H496" />
              <path d="M24 98 H496" />
              <path d="M24 54 H496" />
            </g>
            <path
              className="lv3-contrast__route lv3-momentum-chart__route"
              pathLength="1"
              d={route}
              fill="none"
              strokeDasharray="2 10"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              className="lv3-contrast__route lv3-momentum-chart__route"
              pathLength="1"
              d={route}
              fill="none"
              strokeDasharray="2 12"
              strokeLinecap="round"
            />
            <g className="lv3-momentum-chart__points">
              <text x="82" y="46" textAnchor="middle" fontSize="20">?</text>
              <text x="236" y="74" textAnchor="middle" fontSize="20">?</text>
              <text x="416" y="104" textAnchor="middle" fontSize="20">?</text>
            </g>
          </>
        )}
      </svg>
      {guided ? (
        <div className="lv3-momentum-chart__milestones">
          {GUIDED_MILESTONES.map(({ key, Icon, x, y }, index) => (
            <span
              key={key}
              className="lv3-momentum-chart__milestone"
              style={{ "--milestone-x": `${x}%`, "--milestone-y": `${y}%`, "--milestone-index": index } as CSSProperties}
            >
              <span className="lv3-momentum-chart__milestone-icon">
                <Icon aria-hidden="true" />
              </span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProblemContrast() {
  const t = useTranslations("landingV3.problem");
  const locale = useLocale();
  const shouldReduceMotion = usePrefersReducedMotion();
  const decisionRef = useRef<HTMLSpanElement>(null);
  const decisionInView = useInView(decisionRef, { once: true, amount: 0.75 });

  return (
    <section id="problem" className="lv3-section lv3-problem" aria-labelledby="lv3-problem-title">
      <div className="wrap">
        <header className="lv3-section-head">
          <p className="lv3-eyebrow">{t("eyebrow")}</p>
          <h2 id="lv3-problem-title">{t("title")}</h2>
          <p>{t("body")}</p>
        </header>

        <h3 className="lv3-contrast__title">{t("optionsTitle")}</h3>
        <div className="lv3-contrast reveal" aria-label={t("aria")}>
          <article className="lv3-contrast__lane lv3-contrast__lane--alone">
            <header className="lv3-contrast__lane-head">
              <span className="lv3-contrast__label">{t("without")}</span>
              <p>{t("uncertaintyPath")}</p>
              <h3>{t("aloneQuote")}</h3>
            </header>

            <ComparisonRoute guided={false} />

            <ul className="lv3-contrast__choices lv3-contrast__choices--uncertain">
              {UNCERTAIN_ACTIONS.map(({ key, Icon }) => (
                <li key={key}>
                  <Icon aria-hidden="true" />
                  <strong>{t(`steps.${key}`)}</strong>
                  <span>{t(`details.${key}`)}</span>
                </li>
              ))}
            </ul>

            <ul className="lv3-contrast__outcomes lv3-contrast__outcomes--uncertain">
              {UNCERTAIN_OUTCOMES.map(({ key, Icon }) => (
                <li key={key}><Icon aria-hidden="true" />{t(`outcomes.${key}`)}</li>
              ))}
            </ul>
            <p className="lv3-contrast__summary">{t("aloneSummary")}</p>
          </article>

          <article className="lv3-contrast__lane lv3-contrast__lane--guided">
            <header className="lv3-contrast__lane-head">
              <span className="lv3-contrast__label">{t("with")}</span>
              <p>{t("confidencePath")}</p>
              <h3>{t("guidedQuote")}</h3>
            </header>

            <ComparisonRoute guided />

            <ul className="lv3-contrast__choices">
              {GUIDED_ACTIONS.map(({ key, Icon }) => (
                <li key={key}>
                  <Icon aria-hidden="true" />
                  <strong>{t(`steps.${key}`)}</strong>
                  <span>{t(`details.${key}`)}</span>
                </li>
              ))}
            </ul>

            <ul className="lv3-contrast__outcomes">
              {GUIDED_OUTCOMES.map(({ key, Icon }) => (
                <li key={key}><Icon aria-hidden="true" />{t(`outcomes.${key}`)}</li>
              ))}
            </ul>
            <p className="lv3-contrast__summary">{t("guidedSummary")}</p>
          </article>
        </div>

        <div className="lv3-commitment lv3-problem__commitment">
          <strong>{t("closing")}</strong>
          <p>
            <motion.span
              ref={decisionRef}
              className="lv3-decision-highlight"
              initial={shouldReduceMotion ? false : { opacity: 0.58, scale: 0.97, filter: "blur(3px)" }}
              animate={shouldReduceMotion || decisionInView ? { opacity: 1, scale: 1, filter: "blur(0px)" } : undefined}
              transition={{ duration: 0.86, ease: [0.16, 1, 0.3, 1] }}
            >
              <motion.span
                aria-hidden="true"
                className="lv3-decision-highlight__sweep"
                initial={shouldReduceMotion ? false : { x: "-130%", opacity: 0 }}
                animate={shouldReduceMotion ? undefined : decisionInView ? { x: "130%", opacity: [0, 1, 0] } : { x: "-130%", opacity: 0 }}
                transition={{ delay: 0.2, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
              {t("decision")}
            </motion.span>
          </p>
          <a
            className="lv3-button lv3-button--primary lv3-magic-button"
            href={localizedPath(locale, "/checkup")}
            onClick={() => trackEvent("landing_v3_problem_cta_click", {
              target: "checkup",
              copy_variant: "commitment_v1",
              commitment_moment: "problem",
            })}
          >
            {t("cta")}
          </a>
        </div>
      </div>
    </section>
  );
}
