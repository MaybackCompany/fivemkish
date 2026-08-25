"use client";

import {
  BookOpen,
  Code2,
  Compass,
  FileSearch,
  GraduationCap,
  Layers3,
  LifeBuoy,
  MapPinned,
  MessagesSquare,
  Minus,
  Plus,
  Route,
  ServerCog,
  Sparkles,
  Store,
  Target,
  Users,
  Video,
  Wrench,
  Zap,
  type LucideIcon,
} from "@/components/icons";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useInView } from "motion/react";
import { localizedPath } from "@/lib/member-navigation";
import { trackEvent } from "@/lib/analytics";
import { ExpandableDestinationLink } from "./ExpandableDestinationLink";
import {
  LANDING_OFFER_V3,
  formatOfferPrice,
  offerPlan,
  type OfferV3BillingPeriod,
} from "./offer-v3";
import ComparatorSix from "@/components/comparator-6";

interface OfferCardProps {
  id: "membership" | "vip";
  period: OfferV3BillingPeriod;
  teamEnabled: boolean;
  seats: number;
}

const BENEFIT_ICONS: Record<string, LucideIcon> = {
  paths: Route,
  learning: GraduationCap,
  playbooks: BookOpen,
  community: Users,
  support: LifeBuoy,
  everything: Layers3,
  onboarding: Compass,
  roadmap: MapPinned,
  calls: Video,
  reviews: FileSearch,
  priority: Zap,
  context: Target,
  accountability: Route,
  tebexWebsite: Store,
  fivemServer: ServerCog,
  installDebug: Wrench,
  scriptCreation: Code2,
  discordCreation: MessagesSquare,
};

function BenefitIcon({ benefit }: { benefit: string }) {
  const Icon = BENEFIT_ICONS[benefit] ?? Sparkles;
  return <span className="lv3-price-card__benefit-icon"><Icon aria-hidden="true" /></span>;
}

function OfferCard({ id, period, teamEnabled, seats }: OfferCardProps) {
  const t = useTranslations("landingV3.pricing");
  const locale = useLocale();
  const plan = offerPlan(id);
  const price = plan.prices[period];
  if (!price?.amountMinor) return null;

  const individualHref = localizedPath(locale, plan.previewDestination[period] ?? "/#pricing");
  const teamHref = localizedPath(locale, `/apply?offer=teams&base=${id}&seats=${seats}`);
  const href = teamEnabled ? teamHref : individualHref;
  const benefitKeys = plan.benefitKeysByPeriod?.[period] ?? plan.benefitKeys;
  const eyebrowKey = plan.eyebrowKeyByPeriod?.[period] ?? id;
  const positioningKey = plan.positioningKeyByPeriod?.[period] ?? id;
  const supportingKey = plan.supportingKeyByPeriod?.[period];
  const decisionKey = plan.decisionKeyByPeriod?.[period] ?? id;
  const ctaKey = plan.ctaKeyByPeriod?.[period] ?? id;
  const badgeKey = plan.badgeKeyByPeriod?.[period];

  return (
    <article
      className={`lv3-price-card${id === "vip" ? " lv3-price-card--featured" : ""}`}
      data-plan={id}
    >
      <header>
        <div><span>{t(`labels.eyebrows.${eyebrowKey}`)}</span><h3>{plan.publicName}</h3></div>
        {badgeKey && <strong>{t(`labels.badges.${badgeKey}`)}</strong>}
      </header>
      <div className="lv3-price-card__price"><strong>{formatOfferPrice(price.amountMinor, locale)}</strong><span>{t(period === "monthly" ? "perMonth" : "perYear")}</span></div>
      <div className="lv3-price-card__summary">
        <p className="lv3-price-card__positioning">{t(`positioning.${positioningKey}`)}</p>
        {supportingKey && <p className="lv3-price-card__supporting">{t(`supporting.${supportingKey}`)}</p>}
      </div>
      <p className="lv3-price-card__decision">{t(`decisions.${decisionKey}`)}</p>
      <ExpandableDestinationLink href={href} className={`lv3-button ${id === "vip" ? "lv3-button--primary lv3-magic-button" : "lv3-button--secondary"}`} destination={teamEnabled ? "form" : "checkout"} onClick={() => trackEvent("landing_v3_offer_cta_click", { offer: teamEnabled ? "teams" : id, base_offer: id, seats: teamEnabled ? seats : 1, billing_period: period, destination: teamEnabled ? "team_contact" : "legacy_preview", copy_variant: "commitment_v1", commitment_moment: "pricing" })}>{teamEnabled ? t("teamsControl.cta", { seats }) : t(`ctas.${ctaKey}`)}</ExpandableDestinationLink>
      <ul>{benefitKeys.slice(0, 4).map((key) => <li key={key}><BenefitIcon benefit={key} /><span>{t(`plans.${id}.benefits.${key}`)}</span>{key.toLowerCase().includes("ai") && <small><Sparkles aria-hidden="true" />{t("previewBadge")}</small>}</li>)}</ul>
    </article>
  );
}

function EnterpriseCard() {
  const t = useTranslations("landingV3.pricing");
  const locale = useLocale();
  const plan = offerPlan("enterprise");
  const href = localizedPath(locale, plan.previewDestination.custom ?? "/apply?offer=enterprise");

  return (
    <article className="lv3-price-card lv3-price-card--enterprise" data-plan="enterprise">
      <header><div><span>{t("plans.enterprise.eyebrow")}</span><h3>{plan.publicName}</h3></div><strong>{t("comparison.custom")}</strong></header>
      <div className="lv3-price-card__price"><strong>{t("comparison.custom")}</strong></div>
      <div className="lv3-price-card__summary">
        <p className="lv3-price-card__positioning">{t("plans.enterprise.positioning")}</p>
        <p className="lv3-price-card__supporting">{t("plans.enterprise.description")}</p>
      </div>
      <p className="lv3-price-card__decision">{t("decisions.enterprise")}</p>
      <ExpandableDestinationLink href={href} className="lv3-button lv3-button--secondary" destination="form" onClick={() => trackEvent("landing_v3_offer_cta_click", { offer: "enterprise", billing_period: "custom", copy_variant: "commitment_v1", commitment_moment: "pricing" })}>{t("plans.enterprise.cta")}</ExpandableDestinationLink>
      <ul>{plan.benefitKeys.slice(0, 4).map((key) => <li key={key}><BenefitIcon benefit={key} /><span>{t(`plans.enterprise.benefits.${key}`)}</span></li>)}</ul>
    </article>
  );
}

export function PricingV3({ pageHeading = false }: { pageHeading?: boolean } = {}) {
  const t = useTranslations("landingV3.pricing");
  const finalT = useTranslations("landingV3.final");
  const locale = useLocale();
  const [period, setPeriod] = useState<OfferV3BillingPeriod>(LANDING_OFFER_V3.defaultPeriod);
  const [teamEnabled, setTeamEnabled] = useState(false);
  const [seats, setSeats] = useState(3);
  const periodRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pricingPanelRef = useRef<HTMLDivElement>(null);
  const pricingPanelInView = useInView(pricingPanelRef, { once: true, amount: 0.2 });
  const periods: readonly OfferV3BillingPeriod[] = ["monthly", "annual"];
  const annualMembership = offerPlan("membership").prices.annual;
  const Heading = pageHeading ? "h1" : "h2";

  function choose(next: OfferV3BillingPeriod) {
    if (next === period) return;
    setPeriod(next);
    trackEvent("landing_v3_billing_period_selected", { billing_period: next });
  }

  function onPeriodKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % periods.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + periods.length) % periods.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = periods.length - 1;
    else return;
    event.preventDefault();
    choose(periods[next]);
    periodRefs.current[next]?.focus();
  }

  return (
    <section id="pricing" className="lv3-section lv3-pricing" aria-labelledby="lv3-pricing-title">
      <div className="wrap">
        <header className="lv3-section-head lv3-pricing__head"><p className="lv3-eyebrow">{t("eyebrow")}</p><Heading id="lv3-pricing-title">{t("title")}</Heading><p data-answer-first>{t("body")}</p></header>
        <div className="lv3-pricing__controls">
          <div className="lv3-period-wrap">
            <div className="lv3-period" role="tablist" aria-label={t("periodAria")}>{periods.map((item, index) => <button key={item} ref={(node) => { periodRefs.current[index] = node; }} type="button" role="tab" aria-selected={period === item} aria-controls="lv3-pricing-panel" aria-describedby={item === "annual" ? "lv3-annual-saving" : undefined} tabIndex={period === item ? 0 : -1} onClick={() => choose(item)} onKeyDown={(event) => onPeriodKeyDown(event, index)}>{t(item)}</button>)}</div>
            {annualMembership?.equivalentMonthlyMinor && <p id="lv3-annual-saving" className="lv3-period__saving">{t("annualSaving", { monthly: formatOfferPrice(annualMembership.equivalentMonthlyMinor, locale), saving: formatOfferPrice(annualMembership.savingMinor ?? 0, locale) })}</p>}
          </div>
          <div className="lv3-team-control">
            <button type="button" role="switch" aria-checked={teamEnabled} onClick={() => { setTeamEnabled((value) => !value); trackEvent("landing_v3_team_toggle", { enabled: !teamEnabled }); }}><span><Users aria-hidden="true" />{t("teamsControl.label")}</span><i aria-hidden="true" /></button>
            {teamEnabled && <div className="lv3-seat-stepper" aria-label={t("teamsControl.seatsAria")}><button type="button" aria-label={t("teamsControl.decrease")} disabled={seats <= 2} onClick={() => setSeats((value) => Math.max(2, value - 1))}><Minus aria-hidden="true" /></button><strong>{t("teamsControl.seats", { seats })}</strong><button type="button" aria-label={t("teamsControl.increase")} disabled={seats >= 10} onClick={() => setSeats((value) => Math.min(10, value + 1))}><Plus aria-hidden="true" /></button></div>}
          </div>
        </div>
        <div ref={pricingPanelRef} id="lv3-pricing-panel" className="lv3-pricing__main" role="tabpanel" data-rin={pricingPanelInView ? "" : undefined}><OfferCard id="membership" period={period} teamEnabled={teamEnabled} seats={seats} /><OfferCard id="vip" period={period} teamEnabled={teamEnabled} seats={seats} /><EnterpriseCard /></div>
        <ComparatorSix period={period} />
        <div className="mt-8 flex justify-center">
          <Link
            href={localizedPath(locale, "/checkup")}
            className="lv3-button lv3-button--secondary"
            onClick={() => trackEvent("landing_v3_pricing_checkup_click", { target: "checkup" })}
          >
            {finalT("primary")}
          </Link>
        </div>
      </div>
    </section>
  );
}
