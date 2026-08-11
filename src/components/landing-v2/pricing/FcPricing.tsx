"use client";

import * as React from "react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/providers/CurrencyProvider";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { resolvePrice, resolveEnterprisePackage } from "@/lib/resolve-price";
import { CURRENCY_META, isTier1Currency, type Tier1Currency } from "@/i18n/config";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { checkoutPathSegment, parsePathGoal, selectPathGoal } from "@/lib/hero-path";
import { BoltBadge, ScriptMark, ServerRack } from "./icons";
import { SegmentedControl } from "./segmented-control";
import { StopSlider } from "./stop-slider";
import { FcComparison } from "./FcComparison";
import { FcLogoStrip } from "./FcLogoStrip";
import {
  FC_PERIODS,
  FC_TIERS,
  type FcIncludedRow,
  type FcPeriod,
  type FcTier,
} from "./pricing-data";
import "./fc-tokens.css";

/* ---------------------------------------------------------------------------
   Pricing section, ported 2026-07-26 from MaybackCompany/pricing.

   The DESIGN is upstream's: shared row heights so the three cards align band by
   band, the featured tier marked by form rather than a second hue, chips for
   the three facts a buyer scans first, and one stepped slider for an ordinal
   choice. The ENGINE is ours: every amount comes from resolvePrice so the shown
   price is the charged price in all four currencies, every string comes from
   next-intl so es/fr are not dropped, and the CTAs still thread tier, billing
   and path into checkout.

   The audience switch (server owner / script developer) sits ABOVE the heading:
   it changes WHAT is shown, so it leads and it is the larger control, while the
   billing slider only changes a value on what is already chosen. It is also the
   ONE writer of the goal — it mirrors through selectPathGoal so the CTAs keep
   threading `path=` into checkout, and an inbound ?path= deep link still wins
   on mount.

   Still not ported: the "in every plan" strip.
--------------------------------------------------------------------------- */

/** Shared row heights. Changing a value here keeps all three cards aligned.
    Each row also carries data-fc-row so a probe can address rows by name. */
const ROW = {
  name: "min-h-7",
  who: "min-h-[46px]",
  price: "min-h-[54px]",
  /* Sized to the Enterprise scope slider (26px control + 10px gap + 16px
     labels). The subscription cards fill it with the discount block rather
     than leaving it half empty. */
  note: "min-h-[54px]",
  cta: "min-h-12",
  chips: "min-h-[78px]",
  label: "min-h-5",
  /* Five rows now (owner 2026-07-27): four things the plan DOES plus the one
     it does not. 5 x 20px of text + 4 x 10px gaps = 140. */
  features: "min-h-[140px]",
} as const;

const PERIOD_INDEX = (p: FcPeriod) => FC_PERIODS.findIndex((x) => x.value === p);
const YEARLY_INDEX = PERIOD_INDEX("yearly");

export function FcPricing({ asPageHeading = false }: { asPageHeading?: boolean } = {}) {
  const t = useTranslations("pricingPaths");
  const { currency, setCurrency } = useCurrency();
  const [period, setPeriod] = React.useState<FcPeriod>("yearly");

  /* Display the currency the provider will actually charge, so this section and
     checkout can never disagree (the shown==charged lock). */
  const displayCurrency: Tier1Currency = isTier1Currency(currency) ? currency : "EUR";
  const currencyOptions: Tier1Currency[] = ["EUR", "USD", "GBP", "AED"];

  /* Audience. This is the ONE writer of the goal: the toggle sets local state
     and mirrors it through selectPathGoal so the CTAs keep threading `path=`
     into checkout. An inbound ?path=developer deep link still wins on mount. */
  const [goal, setGoal] = React.useState<"server_owner" | "developer">("server_owner");
  React.useEffect(() => {
    const initial = parsePathGoal(window.location.search);
    if (initial) setGoal(initial);
  }, []);
  const setAudience = React.useCallback((next: "server_owner" | "developer") => {
    setGoal(next);
    selectPathGoal(next);
  }, []);

  const Heading = asPageHeading ? "h1" : "h2";

  return (
    <section
      id="pricing"
      className="fc-pricing"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 900px" }}
      aria-labelledby="pricing-title"
    >
      <div className="wrap">
        {/* Reading order (owner 2026-07-26): say WHERE you are, then let the
            visitor say WHO they are, then how much and how long.

            The audience switch used to sit above the heading, on the upstream
            logic that a control changing WHAT is shown should lead. In practice
            it landed before the section had introduced itself, so the first
            thing on screen was a choice with no context, and at size md it read
            as the section's primary action instead of a filter. It now sits
            with the other controls, small, directly above the period slider. */}
        <div
          id={`fc-aud-panel-${goal}`}
          role="tabpanel"
          aria-labelledby={`fc-aud-tab-${goal}`}
          className="text-center"
        >
          <span className="t-eyebrow"><span className="dot" /> {t("eyebrow")}</span>
          {/* Stays on the shared .t-h1 so this header matches every other
              section. The size came down in the scale itself, not here — a
              one-off size on the money page is exactly the inconsistency the
              owner asked to remove. */}
          <Heading id="pricing-title" className="t-h1 section-head__title">
            {t("heading")}
          </Heading>
          <p className="mx-auto mt-2.5 max-w-[54ch] text-[15px] leading-[1.55] text-[var(--fc-text-tertiary)]">
            {t("subheading")}
          </p>
        </div>

        {/* Controls, grouped and in commitment order: who you are, then how you
            pay. Small so neither competes with the plan CTAs. */}
        <div className="mt-7 flex justify-center">
          <SegmentedControl
            options={[
              { value: "server_owner" as const, label: t("goal.serverOwner"), icon: ServerRack },
              { value: "developer" as const, label: t("goal.developer"), icon: ScriptMark },
            ]}
            value={goal}
            onChange={setAudience}
            size="sm"
            role="tablist"
            idPrefix="fc-aud"
            ariaLabel={t("goal.label")}
          />
        </div>

        {/* Billing period on a stepped slider: monthly to lifetime is an ordinal
            axis of increasing commitment, which a progress bar states and a row
            of tabs cannot. */}
        <div className="mt-6 flex justify-center">
          <StopSlider
            id="fc-period"
            ariaLabel={t("config.billingLabel")}
            stops={FC_PERIODS.map((p) => ({ id: p.value, label: t(`config.${p.key}`) }))}
            index={PERIOD_INDEX(period)}
            onChange={(i) => setPeriod(FC_PERIODS[i].value)}
            badgeAtIndex={YEARLY_INDEX}
            className="w-full max-w-[360px]"
            badge={
              <span
                aria-hidden={period !== "yearly"}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold",
                  "bg-[var(--fc-save-tint)] text-[var(--fc-save)]",
                  "transition-opacity duration-[var(--fc-dur-micro)]",
                  period === "yearly" ? "opacity-100" : "opacity-0",
                )}
              >
                <BoltBadge className="size-4 shrink-0" />
                {t("fc.bestValue")}
              </span>
            }
          />
        </div>

        {/* Currency stays a utility: no label, no capsule, so it never reads as
            a second decision next to the period. */}
        <div className="mt-4 flex justify-center">
          <div className="inline-flex gap-0.5" role="group" aria-label={t("currency.ariaLabel")}>
            {currencyOptions.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={displayCurrency === c}
                onClick={() => setCurrency(c)}
                className={cn(
                  "rounded-full px-3 py-2 font-mono text-[11.5px] font-semibold tracking-normal",
                  "transition-colors duration-[var(--fc-dur-micro)]",
                  displayCurrency === c
                    ? "bg-[var(--fc-chip-bg)] text-[var(--fc-text-primary)] shadow-[inset_0_0_0_1px_var(--fc-border-strong)]"
                    : "text-[var(--fc-text-tertiary)] hover:text-[var(--fc-text-primary)]",
                )}
              >
                {c} {CURRENCY_META[c].symbol}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-3 lg:gap-5">
          {FC_TIERS.map((tier) => (
            <TierCard
              key={tier.id}
              tier={tier}
              period={period}
              currency={displayCurrency}
              goal={goal}
            />
          ))}
        </div>

        {/* Order (owner 2026-07-27): cards -> authority -> detail. The strip
            answers "who are these people" straight after the prices, which is
            the objection that fires there; the 21-row table is for the buyer
            who has already accepted the answer and wants to check one thing. */}
        <div className="mt-14">
          <FcLogoStrip />
        </div>

        {/* Previewed, not hidden: three rows show, the rest is one tap away.
            On BOTH surfaces since 2026-07-26 (owner). */}
        <FcComparison />
      </div>
    </section>
  );
}

function TierCard({
  tier,
  period,
  currency,
  goal,
}: {
  tier: FcTier;
  period: FcPeriod;
  currency: Tier1Currency;
  goal: "server_owner" | "developer";
}) {
  const t = useTranslations("pricingPaths");
  const [scopeIndex, setScopeIndex] = React.useState(0);
  const isEnterprise = tier.tier === "enterprise";
  const scope = tier.scopes?.[scopeIndex];

  /* Enterprise packages are one-time and priced per scope; subscriptions
     resolve the active cadence. Both go through the same seam. */
  const enterpriseCurrency =
    currency === "AED" || currency === "EUR" || currency === "GBP" ? currency : "USD";
  const pkg = scope ? HOUR_PACKAGES.find((h) => h.slug === scope.slug) : undefined;
  const entMinor = scope
    ? (resolveEnterprisePackage(scope.slug, enterpriseCurrency)?.amountMinor ??
       pkg?.usdMinor ?? 0)
    : 0;

  const subTier = isEnterprise ? "pro" : tier.tier;
  const monthlyMinor =
    resolvePrice({ tier: subTier, currency, interval: "monthly", seats: 1 }).planMinor ?? 0;
  const yearlyMinor =
    resolvePrice({ tier: subTier, currency, interval: "yearly", seats: 1 }).planMinor ?? 0;
  const lifetimeMinor =
    resolvePrice({ tier: subTier, currency, interval: "lifetime", seats: 1 }).planMinor ?? 0;

  /* Yearly is quoted as its monthly equivalent, which is what the buyer
     compares against the monthly rate. No annual TOTAL is stated anywhere:
     12 x the monthly-equivalent is not guaranteed to be the sum billed. */
  const amountMinor = isEnterprise
    ? entMinor
    : period === "monthly"
      ? monthlyMinor
      : period === "yearly"
        ? Math.round(yearlyMinor / 12)
        : lifetimeMinor;

  const isOneOff = isEnterprise || period === "lifetime";

  /* ---- e-commerce metrics, all three periods (owner 2026-07-26) -------------
     Every period used to answer "what does it cost" and only Yearly answered
     "what do I save". Now each one carries an anchor and a saving, derived from
     published figures only — a percentage between two real prices is safe
     arithmetic, an invented annual total is not.

       monthly  → what the yearly rate would save (the upgrade hook)
       yearly   → struck monthly rate, save %, absolute per-month saving
       lifetime → break-even in months, and what it saves against paying
                  monthly for that same span

     Enterprise is one-time and has no cadence to compare, so it shows none. */
  const hasSub = !isEnterprise && monthlyMinor > 0;
  const discountPct =
    hasSub && yearlyMinor > 0
      ? Math.round((1 - yearlyMinor / 12 / monthlyMinor) * 100)
      : 0;

  /* Months of the monthly rate it takes to reach the lifetime price. Ceil, so
     the figure never overstates how quickly it pays for itself. */
  const breakEvenMonths =
    hasSub && lifetimeMinor > 0 ? Math.ceil(lifetimeMinor / monthlyMinor) : 0;

  /* MONTHS FREE, not a percentage (owner 2026-07-27, value-perception pass).
     A yearly plan priced at N months of the monthly rate is "12 − N months
     free", and months are a unit the buyer already owns. "Save 34%" cannot be
     felt; "about 4 months free" can. Floored, so the claim is never generous. */
  const monthsFree =
    hasSub && yearlyMinor > 0 ? Math.floor(12 - yearlyMinor / monthlyMinor) : 0;

  const href = isEnterprise
    ? `/checkout?tier=enterprise&hours=${pkg?.hours ?? HOUR_PACKAGES[0].hours}`
    : `/checkout?tier=${tier.tier}&billing=${period}&${checkoutPathSegment(goal)}&step=1`;

  /* The selected scope rewrites the card's LAST feature line rather than adding
     a row, so all three cards keep the same feature-block height. */
  /* Audience overrides. A tier only lists the rows that actually differ, so an
     absent featuresDev/chipsDev falls back to the owner rows and the two
     audiences cannot drift apart on the lines they share. */
  const isDev = goal === "developer";
  const activeChips = isDev && tier.chipsDev ? tier.chipsDev : tier.chips;
  const activeFeatures = isDev && tier.featuresDev ? tier.featuresDev : tier.features;

  const features = activeFeatures.map((f, i) =>
    scope && i === activeFeatures.length - 1
      ? { ...f, label: t(`fc.scopes.${scope.key}.deliverable`) }
      : { ...f, label: t(`fc.plans.${tier.id}.features.${f.key}`) },
  );

  return (
    /* <article>, not <section>: landing-v2.css carries an unscoped
       `section { padding: clamp(72px, 8vh, 112px) 0 }` for page bands, which a
       nested <section> card inherits — it added ~112px of dead space above and
       below the content inside every card. A plan card is self-contained
       content, so article is also the better element. */
    <article
      aria-labelledby={`fc-tier-${tier.id}`}
      data-fc-featured={tier.featured ? "" : undefined}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[var(--fc-radius)] border p-7 sm:p-8",
        "bg-[var(--fc-surface)] shadow-[inset_0_1px_0_var(--fc-hairline)]",
        tier.featured
          ? "border-[var(--fc-accent)]/60 shadow-[inset_0_1px_0_var(--fc-hairline),var(--fc-glow-featured)]"
          : "border-[var(--fc-border)]",
      )}
    >
      {tier.featured ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[var(--fc-accent-tint)]"
            style={{
              maskImage: "linear-gradient(to bottom, black, transparent)",
              WebkitMaskImage: "linear-gradient(to bottom, black, transparent)",
            }}
          />
          {/* The one animated edge on the page belongs to the plan we want
              picked. Uses the .border-beam primitive already in landing-v2.css
              rather than a second motion component. */}
          <span
            className="border-beam"
            aria-hidden
            style={
              {
                "--bb-c1": "var(--fc-beam-from)",
                "--bb-c2": "var(--fc-beam-to)",
                "--bb-duration": "9s",
              } as React.CSSProperties
            }
          />
        </>
      ) : null}

      <div data-fc-row="name" className={cn("relative flex items-center gap-2.5", ROW.name)}>
        <h3
          id={`fc-tier-${tier.id}`}
          className="text-[14px] font-bold uppercase tracking-[0.1em] text-[var(--fc-text-primary)]"
        >
          {t(`plans.${tier.id}.name`)}
        </h3>
        {tier.featured ? (
          <span className="rounded-full bg-[var(--fc-accent)] px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--fc-accent-ink)]">
            {t("fc.mostPopular")}
          </span>
        ) : null}
      </div>

      <p
        data-fc-row="who"
        className={cn(
          "relative mt-2.5 text-[14.5px] leading-[1.45] text-[var(--fc-text-tertiary)]",
          ROW.who,
        )}
      >
        {t(`fc.plans.${tier.id}.${isDev ? "whoDev" : "who"}`)}
      </p>

      <div
        data-fc-row="price"
        className={cn("relative mt-5 flex items-baseline gap-2", ROW.price)}
      >
        {/* No count-up on a price. It has nothing to animate on mount, and on a
            period change it would paint the new figure then spring back through
            amounts that do not exist. The row fades up 4px instead; the slider
            already confirms the interaction. */}
        <span
          key={isEnterprise ? `scope-${scopeIndex}` : `period-${period}`}
          data-fc-animate="price"
          className="flex items-baseline gap-2"
        >
          <span className="text-[42px] font-bold leading-none tracking-[-0.038em] tabular-nums text-[var(--fc-text-primary)]">
            {formatMinorUnits(amountMinor, currency)}
          </span>
          <span className="text-[14px] text-[var(--fc-text-tertiary)]">
            {isOneOff ? t("fc.oneTime") : t("fc.perMonth")}
          </span>
        </span>
      </div>

      {/* Scope selector on Enterprise, discount or billing note everywhere else.
          Same band, so the control sits directly under the price it changes. */}
      <div data-fc-row="note" className={cn("relative mt-4", ROW.note)}>
        {tier.scopes ? (
          <StopSlider
            id={`fc-scope-${tier.id}`}
            ariaLabel={t("config.buildPackageAriaLabel")}
            stops={tier.scopes.map((s) => ({ id: s.slug, label: t(`fc.scopes.${s.key}.label`) }))}
            index={scopeIndex}
            onChange={setScopeIndex}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            {/* Row 1: the anchor and the headline saving. Solid fill, not a
                tint — the savings figure has to be the highlighted element. */}
            {hasSub ? (
              <div className="flex items-center gap-2">
                {period === "yearly" && discountPct > 0 ? (
                  <>
                    <span className="text-[13px] tabular-nums text-[var(--fc-text-tertiary)] line-through">
                      {formatMinorUnits(monthlyMinor, currency)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-[var(--fc-save)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--fc-save-ink)]">
                      {t("billing.saveChip", { pct: discountPct })}
                    </span>
                  </>
                ) : null}
                {/* Lifetime's headline is the thing no subscription can say:
                    it stops charging. That is the value; the break-even months
                    below are the proof, not the pitch. */}
                {period === "lifetime" ? (
                  <span className="inline-flex items-center rounded-full bg-[var(--fc-save)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--fc-save-ink)]">
                    {t("fc.neverCharges")}
                  </span>
                ) : null}
                {period === "monthly" && monthsFree > 0 ? (
                  <span className="inline-flex items-center rounded-full bg-[var(--fc-save-tint)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--fc-save)]">
                    {t("fc.monthsFreeChip", { months: monthsFree })}
                  </span>
                ) : null}
              </div>
            ) : null}

            {/* Row 2: the saving stated as VALUE, not as arithmetic.
                The old lines compared our price against our own other price
                ("$35.91 less than 10 months of monthly"), which still reads as
                cost and asks the buyer to do the accounting. These state what
                they get: months they do not pay for, and the fact that a
                lifetime purchase stops charging. Figures derived, never
                written; the cents-level precision is gone because false
                precision on an approximate comparison costs credibility. */}
            <p className="text-[12.5px] text-[var(--fc-text-tertiary)]">
              {/* The chip above already carries the headline claim, so this
                  line must ADD, never restate it. Lifetime's chip says it stops
                  charging, so the line gives the proof; monthly's chip carries
                  the months, so the line gives the terms. */}
              {period === "yearly" && monthsFree > 0
                ? t("fc.monthsFree", { months: monthsFree })
                : period === "lifetime" && breakEvenMonths > 0
                  ? t("fc.lifetimeProof", { months: breakEvenMonths })
                  : t(`fc.billingNote.${period}`)}
            </p>
          </div>
        )}
      </div>

      <Link
        href={href}
        data-fc-row="cta"
        className={cn(
          "relative mt-2 flex w-full items-center justify-center rounded-[var(--fc-radius-sm)]",
          "text-[15px] font-semibold outline-none",
          "transition-[background-color,border-color,transform,box-shadow] duration-[var(--fc-dur-micro)] ease-out",
          "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fc-surface)]",
          "focus-visible:ring-[var(--fc-accent)]",
          "active:scale-[0.985] active:shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]",
          ROW.cta,
          /* Three ranks of intent without a second hue: the one saturated fill
             goes to the plan we want picked, the other two are outlines that
             differ by border weight. */
          tier.featured
            ? "border border-transparent bg-[var(--fc-cta-feat-bg)] text-[var(--fc-cta-feat-ink)] hover:bg-[var(--fc-cta-feat-bg-hover)] active:bg-[var(--fc-cta-feat-bg-press)]"
            : cn(
                "bg-transparent text-[var(--fc-text-primary)]",
                "hover:border-[var(--fc-accent)] hover:bg-[var(--fc-accent-tint)]",
                "active:bg-[var(--fc-accent-tint)] active:border-[var(--fc-accent-press)]",
                isEnterprise
                  ? "border border-[var(--fc-border)]"
                  : "border border-[var(--fc-border-strong)]",
              ),
        )}
      >
        {t(`plans.${tier.id}.cta`)}
      </Link>

      <ul
        data-fc-row="chips"
        /* Grid of three, not flex-wrap (owner 2026-07-27). Wrapping put two
           chips on the first line and one on the second, and because each card
           has different label widths the break landed differently per card, so
           the row read as broken rather than as a set. A 3-column grid keeps
           the same shape in every card at every width; below 1024 they still
           wrap, but identically across all three. */
        className={cn("relative mt-5 grid grid-cols-3 content-start gap-1.5", ROW.chips)}
      >
        {activeChips.map((chip) => {
          const Icon = chip.icon;
          return (
            <li
              key={chip.key}
              /* Column-shaped, not pill-shaped: three equal cells stack the
                 icon over a short label, which fits the card width where three
                 horizontal pills never could. */
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-[10px] border px-1.5 py-2 text-center",
                "text-[11.5px] font-medium leading-[1.25] tabular-nums",
                chip.primary
                  ? "border-[var(--fc-border-strong)] bg-[var(--fc-chip-bg)] text-[var(--fc-text-primary)]"
                  : "border-[var(--fc-border)] bg-[var(--fc-chip-bg)] text-[var(--fc-text-secondary)]",
              )}
            >
              <Icon className="size-3.5 shrink-0 text-[var(--fc-text-tertiary)]" aria-hidden />
              <span className="min-w-0">{t(`fc.plans.${tier.id}.chips.${chip.key}`)}</span>
            </li>
          );
        })}
      </ul>

      <hr className="relative mt-5 h-px border-0 bg-[var(--fc-border)]" />

      <p
        data-fc-row="label"
        className={cn(
          "relative mt-5 text-[12.5px] font-bold uppercase tracking-[0.08em] text-[var(--fc-text-tertiary)]",
          ROW.label,
        )}
      >
        {t(`fc.plans.${tier.id}.inherit`)}
      </p>

      <ul
        data-fc-row="features"
        className={cn("relative mt-3.5 flex flex-col gap-2.5", ROW.features)}
      >
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <li
              key={feature.key}
              className={cn(
                "flex gap-2.5 text-[14px] leading-[1.42]",
                /* Excluded lines are tertiary, not disabled: what a plan does
                   NOT include is information the buyer needs to choose. */
                feature.included
                  ? "text-[var(--fc-text-secondary)]"
                  : "text-[var(--fc-text-tertiary)]",
              )}
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-[var(--fc-text-tertiary)]" aria-hidden />
              <span>{feature.label}</span>
            </li>
          );
        })}
      </ul>

      <div data-fc-row="included" className="relative mt-auto pt-6">
        <p className="text-[12.5px] font-bold uppercase tracking-[0.08em] text-[var(--fc-text-tertiary)]">
          {t("fc.includedLabel")}
        </p>
        <ul className="mt-3 flex flex-col">
          {tier.included.map((row) => (
            <IncludedItem key={row.key} row={row} />
          ))}
        </ul>
      </div>
    </article>
  );
}

function IncludedItem({ row }: { row: FcIncludedRow }) {
  const t = useTranslations("pricingPaths");
  const Icon = row.icon;
  const muted = row.tone === "none";
  return (
    <li className="flex items-center gap-2.5 border-b border-[var(--fc-border)] py-2.5 text-[13.5px] last:border-b-0 last:pb-0">
      {/* Muted rows read as secondary through one step down plus the badge,
          never through a disabled gray that fails contrast outright. */}
      <Icon className="size-4 shrink-0 text-[var(--fc-text-tertiary)]" aria-hidden />
      <span
        className={cn(
          "flex-1 leading-[1.35]",
          muted ? "text-[var(--fc-text-tertiary)]" : "text-[var(--fc-text-secondary)]",
        )}
      >
        {t(`fc.included.${row.key}`)}
      </span>
      <span
        className={cn(
          "shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold",
          row.tone === "yes" && "bg-[var(--fc-success)] text-[var(--fc-success-ink)]",
          row.tone === "soft" && "bg-[var(--fc-accent-tint)] text-[var(--fc-accent-text)]",
          row.tone === "none" && "bg-[var(--fc-chip-bg)] text-[var(--fc-text-tertiary)]",
        )}
      >
        {t(`fc.badges.${row.badgeKey}`)}
      </span>
    </li>
  );
}

export default FcPricing;

