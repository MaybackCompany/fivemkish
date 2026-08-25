"use client";

import Image from "next/image";
import { CalendarDays, Ticket } from "@/components/icons";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics";
import {
  FiveMCoachProductShell,
  PreviewHeader,
  PreviewPanel,
  PreviewProgress,
  PreviewRow,
  PreviewStatus,
} from "@/components/landing-v2/product-preview";
import { Icon, type IconKey } from "./icons";
import { SectionIntro } from "./SectionIntro";

type PlanKey = "diy" | "withus" | "foryou";
type ProductPreviewKey = "monthly" | "annual" | "vip";

interface CommitmentPlan {
  key: PlanKey;
  previewKey: ProductPreviewKey;
  inside: readonly IconKey[];
  recommended?: boolean;
  premium?: boolean;
}

const PLANS: readonly CommitmentPlan[] = [
  { key: "diy", previewKey: "monthly", inside: ["Book", "Wrench", "Users"] },
  {
    key: "withus",
    previewKey: "annual",
    inside: ["Map", "Book", "Users"],
    recommended: true,
  },
  {
    key: "foryou",
    previewKey: "vip",
    inside: ["Headset", "Map", "Wrench"],
    premium: true,
  },
];

function nextTabIndex(key: KeyboardEvent<HTMLButtonElement>["key"], index: number) {
  if (key === "ArrowRight") return (index + 1) % PLANS.length;
  if (key === "ArrowLeft") return (index - 1 + PLANS.length) % PLANS.length;
  if (key === "Home") return 0;
  if (key === "End") return PLANS.length - 1;
  return null;
}

function CommitmentVisual({ planKey }: { planKey: PlanKey }) {
  const t = useTranslations("helpLevel");

  if (planKey === "diy") {
    const tiles = [
      {
        icon: Icon.Wrench,
        title: t("productPreview.monthly.toolsTitle"),
        meta: t("productPreview.monthly.toolsMeta"),
      },
      {
        icon: Icon.Book,
        title: t("productPreview.monthly.guidesTitle"),
        meta: t("productPreview.monthly.guidesMeta"),
      },
      {
        icon: Icon.Users,
        title: t("productPreview.monthly.communityTitle"),
        meta: t("productPreview.monthly.communityMeta"),
      },
      {
        icon: Icon.Headset,
        title: t("productPreview.monthly.supportTitle"),
        meta: t("productPreview.monthly.supportMeta"),
      },
    ];

    return (
      <div className="hl-visual hl-visual--monthly" aria-hidden="true">
        <FiveMCoachProductShell className="hl-product">
          <PreviewHeader brand={t("productPreview.brandName")}>
            <span className="hl-product__context">
              <span>{t("productPreview.monthly.surfaceTitle")}</span>
              <PreviewStatus tone="neutral">{t("paths.diy.tier")}</PreviewStatus>
            </span>
          </PreviewHeader>

          <div className="hl-product__body hl-product__body--monthly">
            <PreviewPanel className="hl-product__continue">
              <div className="hl-product__continue-head">
                <span className="hl-product__feature-icon"><Icon.Book /></span>
                <span className="hl-product__feature-copy">
                  <small>{t("productPreview.monthly.continueLabel")}</small>
                  <strong>{t("productPreview.monthly.courseTitle")}</strong>
                </span>
                <PreviewStatus tone="accent">
                  {t("productPreview.monthly.resumeLabel")}
                </PreviewStatus>
              </div>
              <PreviewProgress
                value={64}
                label={t("productPreview.monthly.progressLabel")}
              />
            </PreviewPanel>

            <div className="hl-product__tile-grid">
              {tiles.map(({ icon: TileIcon, title, meta }) => (
                <PreviewPanel className="hl-product__tile" key={title}>
                  <span className="hl-product__tile-icon"><TileIcon /></span>
                  <span>
                    <strong>{title}</strong>
                    <small>{meta}</small>
                  </span>
                </PreviewPanel>
              ))}
            </div>
          </div>
        </FiveMCoachProductShell>
      </div>
    );
  }

  if (planKey === "withus") {
    const steps = [
      {
        title: t("productPreview.annual.step1"),
        status: t("productPreview.annual.completeLabel"),
        tone: "success" as const,
        icon: <Icon.Check />,
      },
      {
        title: t("productPreview.annual.step2"),
        status: t("productPreview.annual.nextLabel"),
        tone: "accent" as const,
        icon: <Icon.Map />,
      },
      {
        title: t("productPreview.annual.step3"),
        status: t("productPreview.annual.plannedLabel"),
        tone: "neutral" as const,
        icon: <Icon.Layers />,
      },
    ];

    return (
      <div className="hl-visual hl-visual--annual" aria-hidden="true">
        <FiveMCoachProductShell className="hl-product">
          <PreviewHeader brand={t("productPreview.brandName")}>
            <span className="hl-product__context">
              <span>{t("productPreview.annual.surfaceTitle")}</span>
              <PreviewStatus tone="accent">{t("paths.withus.tier")}</PreviewStatus>
            </span>
          </PreviewHeader>

          <div className="hl-product__body hl-product__body--annual">
            <PreviewPanel className="hl-product__roadmap">
              <div className="hl-product__roadmap-head">
                <span className="hl-product__feature-icon"><Icon.Map /></span>
                <strong>{t("productPreview.annual.roadmapLabel")}</strong>
              </div>
              <PreviewProgress
                value={42}
                label={t("productPreview.annual.progressLabel")}
              />
              <div className="hl-product__rows">
                {steps.map((step) => (
                  <PreviewRow
                    key={step.title}
                    icon={step.icon}
                    title={step.title}
                    trailing={
                      <PreviewStatus tone={step.tone}>{step.status}</PreviewStatus>
                    }
                  />
                ))}
              </div>
            </PreviewPanel>

            <div className="hl-product__annual-support">
              <PreviewPanel>
                <PreviewRow icon={<Icon.Book />}>
                  <span className="hl-product__row-title">
                    {t("productPreview.annual.continueTitle")}
                  </span>
                  <span className="hl-product__row-meta">
                    {t("productPreview.annual.continueMeta")}
                  </span>
                </PreviewRow>
              </PreviewPanel>
              <PreviewPanel>
                <PreviewRow icon={<CalendarDays />}>
                  <span className="hl-product__row-title">
                    {t("productPreview.annual.calendarTitle")}
                  </span>
                  <span className="hl-product__row-meta">
                    {t("productPreview.annual.calendarMeta")}
                  </span>
                </PreviewRow>
              </PreviewPanel>
            </div>
          </div>
        </FiveMCoachProductShell>
      </div>
    );
  }

  return (
    <div className="hl-visual hl-visual--vip" aria-hidden="true">
      <FiveMCoachProductShell className="hl-product">
        <PreviewHeader brand={t("productPreview.brandName")}>
          <span className="hl-product__context">
            <span>{t("productPreview.vip.surfaceTitle")}</span>
            <PreviewStatus tone="accent">{t("paths.foryou.tier")}</PreviewStatus>
          </span>
        </PreviewHeader>

        <div className="hl-product__body hl-product__body--vip">
          <PreviewPanel className="hl-product__operator">
            <Image
              src="/landing-v2-assets/operators/kishi.webp"
              alt=""
              width={64}
              height={64}
            />
            <span>
              <strong>{t("productPreview.vip.operatorName")}</strong>
              <small>{t("productPreview.vip.operatorRole")}</small>
            </span>
            <PreviewStatus tone="accent">{t("badgePremium")}</PreviewStatus>
          </PreviewPanel>

          <PreviewPanel>
            <small className="hl-product__panel-label">
              {t("productPreview.vip.ticketLabel")}
            </small>
            <PreviewRow
              icon={<Ticket />}
              trailing={
                <PreviewStatus tone="success">
                  {t("productPreview.vip.ticketStatus")}
                </PreviewStatus>
              }
            >
              <span className="hl-product__row-title">
                {t("productPreview.vip.ticketTitle")}
              </span>
              <span className="hl-product__row-meta">
                {t("productPreview.vip.ticketMeta")}
              </span>
            </PreviewRow>
          </PreviewPanel>

          <PreviewPanel>
            <small className="hl-product__panel-label">
              {t("productPreview.vip.bookingLabel")}
            </small>
            <PreviewRow icon={<CalendarDays />}>
              <span className="hl-product__row-title">
                {t("productPreview.vip.bookingTitle")}
              </span>
              <span className="hl-product__row-meta">
                {t("productPreview.vip.bookingMeta")}
              </span>
            </PreviewRow>
          </PreviewPanel>

          <PreviewPanel className="hl-product__boundary">
            <span className="hl-product__boundary-icon"><Icon.Wrench /></span>
            <span>
              <strong>{t("productPreview.vip.boundaryTitle")}</strong>
              <small>{t("productPreview.vip.boundaryBody")}</small>
            </span>
          </PreviewPanel>
        </div>
      </FiveMCoachProductShell>
    </div>
  );
}

export function HelpLevel() {
  const t = useTranslations("helpLevel");
  const [activePlan, setActivePlan] = useState<PlanKey>("withus");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const plan = PLANS.find((item) => item.key === activePlan) ?? PLANS[1];

  function selectPlan(nextPlan: PlanKey, source = "tab") {
    if (nextPlan === activePlan) return;
    setActivePlan(nextPlan);
    trackEvent("help_level_selected", { plan: nextPlan, source });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const nextIndex = nextTabIndex(event.key, index);
    if (nextIndex === null) return;
    event.preventDefault();
    selectPlan(PLANS[nextIndex].key, "keyboard");
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <section
      id="paths"
      className="hl"
      aria-labelledby="commitment-title"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 780px" }}
    >
      <div className="wrap">
        <SectionIntro
          id="commitment-title"
          eyebrow={t("productPreview.eyebrow")}
          title={t("productPreview.headline")}
          description={t("productPreview.sub")}
        />

        <div
          className="hl-tabs"
          role="tablist"
          aria-label={t("productPreview.headline")}
        >
          {PLANS.map((item, index) => {
            const selected = item.key === activePlan;
            return (
              <button
                key={item.key}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={`commitment-tab-${item.key}`}
                className="hl-tab"
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="commitment-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => selectPlan(item.key)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <span>{t(`paths.${item.key}.tier`)}</span>
                {item.recommended && <small>{t("badgeRecommended")}</small>}
              </button>
            );
          })}
        </div>

        <div
          id="commitment-panel"
          className="hl-stage reveal"
          role="tabpanel"
          aria-labelledby={`commitment-tab-${activePlan}`}
        >
          <article className="hl-copy" key={`copy-${activePlan}`}>
            <div className="hl-copy__meta">
              <span>{t(`paths.${activePlan}.tier`)}</span>
              {plan.recommended && <strong>{t("badgeRecommended")}</strong>}
              {plan.premium && <strong>{t("badgePremium")}</strong>}
            </div>

            <h3>{t(`productPreview.${plan.previewKey}.title`)}</h3>
            <p className="hl-copy__promise">
              {t(`productPreview.${plan.previewKey}.promise`)}
            </p>
            <p className="hl-copy__fit">
              {t(`productPreview.${plan.previewKey}.statement`)}
            </p>

            <a
              className="hl-cta"
              href="#pricing"
              onClick={() => trackEvent("help_level_cta_click", { path: activePlan })}
            >
              {t("cta")}
            </a>

            <ul className="hl-benefits">
              {plan.inside.map((icon, index) => {
                const BenefitIcon = Icon[icon];
                return (
                  <li key={icon}>
                    <span>
                      {t(`productPreview.${plan.previewKey}.benefit${index + 1}`)}
                    </span>
                    <BenefitIcon />
                  </li>
                );
              })}
            </ul>
          </article>

          <CommitmentVisual key={`visual-${activePlan}`} planKey={activePlan} />
        </div>
      </div>

      <style>{`
        .hl {
          scroll-margin-top: 104px;
        }

        .hl-tabs {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          width: min(100%, 820px);
          margin: 40px auto 0;
          border-bottom: 1px solid var(--border);
        }

        .hl-tab {
          position: relative;
          display: grid;
          min-height: 68px;
          place-items: center;
          align-content: center;
          gap: 4px;
          padding: 10px 16px;
          color: var(--text-mute);
          font-size: 14px;
          font-weight: 650;
          text-align: center;
          transition: color 160ms ease;
        }

        .hl-tab::after {
          content: "";
          position: absolute;
          right: 12px;
          bottom: -1px;
          left: 12px;
          height: 3px;
          border-radius: var(--r-pill) var(--r-pill) 0 0;
          background: var(--accent);
          opacity: 0;
          transform: scaleX(0.55);
          transition:
            opacity 160ms ease,
            transform 160ms ease;
        }

        .hl-tab:hover {
          color: var(--text);
        }

        .hl-tab[aria-selected="true"] {
          color: var(--text);
        }

        .hl-tab[aria-selected="true"]::after {
          opacity: 1;
          transform: scaleX(1);
        }

        .hl-tab small {
          max-width: 24ch;
          color: var(--accent);
          font-family: var(--font-mono);
          font-size: 10px;
          font-weight: 700;
          line-height: 1.2;
          text-wrap: balance;
        }

        .hl-tab:focus-visible,
        .hl-cta:focus-visible {
          outline: 2px solid var(--accent);
          outline-offset: 3px;
        }

        .hl-stage {
          display: grid;
          grid-template-columns: minmax(310px, 0.78fr) minmax(0, 1.22fr);
          gap: 18px;
          max-width: 1180px;
          min-height: 520px;
          margin: 24px auto 0;
        }

        .hl-copy,
        .hl-visual {
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: clamp(18px, 2vw, 26px);
        }

        .hl-copy {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: clamp(30px, 4vw, 52px);
          background: color-mix(in oklab, var(--surface-2) 72%, var(--surface));
          animation: hl-panel-in 180ms ease-out both;
        }

        .hl-copy__meta {
          display: flex;
          min-height: 28px;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }

        .hl-copy__meta > span {
          color: var(--accent);
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 0.07em;
          text-transform: uppercase;
        }

        .hl-copy__meta > strong {
          padding: 5px 9px;
          border: 1px solid var(--accent-line);
          border-radius: var(--r-pill);
          background: var(--accent-ghost);
          color: var(--accent);
          font-family: var(--font-mono);
          font-size: 10px;
          font-weight: 700;
        }

        .hl-copy h3 {
          max-width: 15ch;
          margin: 22px 0 0;
          color: var(--text);
          font-family: var(--font-display);
          font-size: clamp(28px, 3.2vw, 42px);
          line-height: 1.08;
          letter-spacing: -0.034em;
          text-wrap: balance;
        }

        .hl-copy__promise {
          max-width: 54ch;
          margin: 18px 0 0;
          color: var(--text-mute);
          font-size: 15px;
          line-height: 1.65;
        }

        .hl-copy__fit {
          max-width: 48ch;
          margin: 18px 0 0;
          padding-inline-start: 13px;
          border-inline-start: 2px solid var(--accent);
          color: var(--text);
          font-size: 13px;
          font-weight: 600;
          line-height: 1.55;
        }

        .hl-cta {
          display: inline-flex;
          min-height: 44px;
          align-items: center;
          margin-top: 22px;
          border-bottom: 1px solid currentColor;
          color: var(--accent-hover);
          font-size: 14px;
          font-weight: 750;
          text-decoration: none;
          transition: opacity 160ms ease, transform 160ms ease;
        }

        .hl-cta:hover {
          opacity: 0.82;
          transform: translateY(-1px);
        }

        .hl-benefits {
          width: 100%;
          margin: auto 0 0;
          padding: 30px 0 0;
          list-style: none;
        }

        .hl-benefits li {
          display: flex;
          min-height: 52px;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          border-top: 1px solid var(--border);
          color: var(--text);
          font-size: 13px;
          font-weight: 650;
          line-height: 1.4;
        }

        .hl-benefits li:last-child {
          border-bottom: 1px solid var(--border);
        }

        .hl-benefits svg {
          width: 17px;
          height: 17px;
          flex: none;
          color: var(--accent);
        }

        .hl-visual {
          position: relative;
          display: grid;
          min-width: 0;
          min-height: 520px;
          place-items: center;
          padding: clamp(22px, 4vw, 44px);
          background: color-mix(in oklab, var(--surface-2) 88%, var(--surface));
          animation: hl-panel-in 180ms ease-out both;
        }

        .hl-product {
          width: min(100%, 620px);
          overflow: hidden;
          border: 1px solid color-mix(in oklab, var(--accent-ink) 15%, transparent);
          border-radius: 18px;
          box-shadow: 0 16px 32px -24px color-mix(in oklab, var(--text) 62%, transparent);
        }

        .hl-product__context {
          display: flex;
          min-width: 0;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
        }

        .hl-product__context > span:first-child {
          color: color-mix(in oklab, var(--accent-ink) 68%, transparent);
          font-family: var(--font-mono);
          font-size: 10px;
          font-weight: 700;
          line-height: 1.2;
          text-align: end;
          text-transform: uppercase;
        }

        .hl-product__body {
          display: grid;
          min-height: 388px;
          padding: 18px 0 0;
        }

        .hl-product__body--monthly {
          align-content: center;
          gap: 14px;
        }

        .hl-product__continue {
          padding: 16px;
        }

        .hl-product__continue-head {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr) auto;
          align-items: center;
          gap: 10px;
          margin-bottom: 14px;
        }

        .hl-product__feature-icon,
        .hl-product__tile-icon,
        .hl-product__boundary-icon {
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: var(--accent-ghost);
          color: var(--accent-hover);
        }

        .hl-product__feature-icon {
          width: 36px;
          height: 36px;
        }

        .hl-product__feature-icon svg {
          width: 17px;
          height: 17px;
        }

        .hl-product__feature-copy,
        .hl-product__tile > span:last-child,
        .hl-product__operator > span:nth-child(2),
        .hl-product__boundary > span:last-child {
          display: grid;
          min-width: 0;
          gap: 3px;
        }

        .hl-product__feature-copy small,
        .hl-product__operator small,
        .hl-product__boundary small {
          color: color-mix(in oklab, var(--accent-ink) 58%, transparent);
          font-size: 10.5px;
          line-height: 1.35;
        }

        .hl-product__feature-copy small {
          font-family: var(--font-mono);
          font-weight: 700;
          text-transform: uppercase;
        }

        .hl-product__feature-copy strong {
          font-size: 13px;
          line-height: 1.3;
          text-wrap: balance;
        }

        .hl-product__tile-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .hl-product__tile {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          align-items: center;
          gap: 10px;
          min-height: 76px;
          padding: 12px;
        }

        .hl-product__tile-icon {
          width: 32px;
          height: 32px;
        }

        .hl-product__tile-icon svg {
          width: 15px;
          height: 15px;
        }

        .hl-product__tile strong {
          font-size: 12px;
          line-height: 1.25;
        }

        .hl-product__tile small {
          color: color-mix(in oklab, var(--accent-ink) 56%, transparent);
          font-size: 10.5px;
          line-height: 1.35;
        }

        .hl-product__body--annual {
          grid-template-columns: minmax(0, 1.35fr) minmax(170px, 0.65fr);
          align-items: center;
          gap: 12px;
        }

        .hl-product__roadmap {
          padding: 15px;
        }

        .hl-product__roadmap-head {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 13px;
        }

        .hl-product__roadmap-head strong {
          font-size: 13px;
          line-height: 1.3;
        }

        .hl-product__rows {
          margin-top: 10px;
          overflow: hidden;
          border: 1px solid color-mix(in oklab, var(--accent-ink) 10%, transparent);
          border-radius: 12px;
        }

        .hl-product__row-title,
        .hl-product__row-meta {
          overflow-wrap: anywhere;
        }

        .hl-product__row-title {
          font-size: 11px;
          font-weight: 700;
          line-height: 1.3;
        }

        .hl-product__row-meta {
          color: color-mix(in oklab, var(--accent-ink) 56%, transparent);
          font-family: var(--font-mono);
          font-size: 10px;
          line-height: 1.35;
        }

        .hl-product__annual-support {
          display: grid;
          gap: 10px;
        }

        .hl-product__body--vip {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-content: center;
          gap: 10px;
        }

        .hl-product__operator,
        .hl-product__boundary {
          grid-column: 1 / -1;
        }

        .hl-product__operator {
          display: grid;
          grid-template-columns: 58px minmax(0, 1fr) auto;
          align-items: center;
          gap: 12px;
          padding: 12px;
        }

        .hl-product__operator img {
          width: 58px;
          height: 58px;
          border: 1px solid color-mix(in oklab, var(--accent-ink) 16%, transparent);
          border-radius: 14px;
          object-fit: cover;
        }

        .hl-product__operator strong,
        .hl-product__boundary strong {
          font-size: 12px;
          line-height: 1.3;
        }

        .hl-product__panel-label {
          display: block;
          padding: 10px 10px 0;
          color: color-mix(in oklab, var(--accent-ink) 58%, transparent);
          font-family: var(--font-mono);
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
        }

        .hl-product__boundary {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          align-items: center;
          gap: 11px;
          padding: 13px;
          border-color: var(--accent-line);
          background: var(--accent-ghost);
        }

        .hl-product__boundary-icon {
          width: 36px;
          height: 36px;
          background: var(--accent-ghost);
          color: var(--accent-hover);
        }

        .hl-product__boundary-icon svg {
          width: 17px;
          height: 17px;
        }

        @keyframes hl-panel-in {
          from { opacity: 0.72; transform: translateY(5px); }
          to { opacity: 1; transform: none; }
        }

        @media (max-width: 960px) {
          .hl-stage {
            grid-template-columns: 1fr;
          }

          .hl-copy {
            min-height: 460px;
          }

          .hl-visual {
            min-height: 520px;
          }
        }

        @media (max-width: 560px) {
          .hl-tabs {
            margin-top: 28px;
          }

          .hl-tab {
            min-height: 72px;
            padding-inline: 6px;
            font-size: 12.5px;
          }

          .hl-tab small {
            max-width: 16ch;
            font-size: 10px;
          }

          .hl-stage {
            margin-top: 18px;
          }

          .hl-copy {
            min-height: 0;
            padding: 26px 22px;
          }

          .hl-copy h3 {
            font-size: 30px;
          }

          .hl-benefits {
            margin-top: 24px;
          }

          .hl-visual {
            min-height: 0;
            padding: 14px;
          }

          .hl-product__context {
            gap: 5px;
          }

          .hl-product__context > span:first-child {
            font-size: 10px;
          }

          .hl-product__body {
            min-height: 0;
            padding-top: 14px;
          }

          .hl-product__tile {
            grid-template-columns: 28px minmax(0, 1fr);
            min-height: 84px;
            gap: 7px;
            padding: 8px;
          }

          .hl-product__tile-icon {
            width: 28px;
            height: 28px;
          }

          .hl-product__body--annual,
          .hl-product__body--vip {
            grid-template-columns: 1fr;
          }

          .hl-product__annual-support {
            grid-template-columns: 1fr;
          }

          .hl-product__operator,
          .hl-product__boundary {
            grid-column: auto;
          }

          .hl-product__operator {
            grid-template-columns: 52px minmax(0, 1fr);
          }

          .hl-product__operator img {
            width: 52px;
            height: 52px;
          }

          .hl-product__operator > span:last-child {
            grid-column: 2;
            justify-self: start;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hl-tab,
          .hl-tab::after,
          .hl-copy,
          .hl-visual,
          .hl-cta {
            animation: none;
            transition: none;
          }
        }
      `}</style>
    </section>
  );
}

export default HelpLevel;
