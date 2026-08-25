"use client";

import NumberFlow from "@number-flow/react";
import { Check, Layers3 } from "@/components/icons";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicPlanPage } from "@/lib/offer-pages";
import type { AudiencePath } from "@/lib/audience-path";
import { trackMarketingEvent } from "@/lib/analytics";
import styles from "./OfferPage.module.css";

type BillingPeriod = "monthly" | "annual";

function euro(minor: number) {
  return minor / 100;
}

export function SinglePlanPricing({
  plan,
  monthlyHref,
  annualHref,
  customHref,
  audiencePath,
  source,
}: {
  plan: PublicPlanPage;
  monthlyHref?: string;
  annualHref?: string;
  customHref?: string;
  audiencePath: AudiencePath;
  source: string;
}) {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("annual");
  const priced = plan.price !== null;
  const activeMinor = priced
    ? billingPeriod === "monthly"
      ? plan.price?.monthlyMinor
      : plan.price?.annualMinor
    : undefined;
  const activeHref = priced
    ? billingPeriod === "monthly"
      ? monthlyHref
      : annualHref
    : customHref;

  useEffect(() => {
    trackMarketingEvent("view_offer", {
      offer: plan.publicName,
      surface: "plan-page",
      source,
      audience_path: audiencePath,
      current_path: window.location.pathname,
    });
  }, [audiencePath, plan.publicName, source]);

  return (
    <div>
      {priced ? (
        <div className={styles.billingWrap}>
          <div className={styles.billingToggle} aria-label="Billing period">
            <span
              aria-hidden="true"
              className={styles.billingIndicator}
              data-period={billingPeriod}
            />
            <button
              type="button"
              className={styles.billingButton}
              data-active={billingPeriod === "monthly"}
              aria-pressed={billingPeriod === "monthly"}
              onClick={() => setBillingPeriod("monthly")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={styles.billingButton}
              data-active={billingPeriod === "annual"}
              aria-pressed={billingPeriod === "annual"}
              onClick={() => setBillingPeriod("annual")}
            >
              Annual
            </button>
          </div>
          <p className={styles.saving} aria-live="polite">
            {billingPeriod === "annual" && plan.price?.annualSavingMinor ? (
              <><strong>Save €{euro(plan.price.annualSavingMinor).toFixed(0)}</strong> with annual billing</>
            ) : (
              "Change or cancel before the next billing period"
            )}
          </p>
        </div>
      ) : null}

      <div className={styles.priceCard}>
        <h2>{plan.cardTitle}</h2>
        <p className={styles.priceCardDescription}>{plan.cardDescription}</p>
        <p className={styles.decisionLine}>{plan.decisionLine}</p>

        <div className={styles.price} aria-live="polite">
          {priced && activeMinor != null ? (
            <>
              <NumberFlow
                value={euro(activeMinor)}
                format={{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }}
                className={styles.priceValue}
              />
              <div className={styles.priceMeta}>
                <span>per {billingPeriod === "monthly" ? "month" : "year"}</span>
                {billingPeriod === "annual" && plan.price?.annualEquivalentMonthlyMinor ? (
                  <div>€{euro(plan.price.annualEquivalentMonthlyMinor).toFixed(2)} monthly equivalent</div>
                ) : null}
              </div>
            </>
          ) : (
            <span className={styles.customPrice}>Custom</span>
          )}
        </div>

        {activeHref ? (
          <Link
            href={activeHref}
            className={styles.primaryButton}
            onClick={() => trackMarketingEvent("select_plan", {
              offer: plan.publicName,
              billing: priced ? billingPeriod === "annual" ? "yearly" : "monthly" : "custom",
              cta_placement: "plan-price-card",
              source,
              audience_path: audiencePath,
              current_path: window.location.pathname,
            })}
          >
            {plan.ctaLabel}
          </Link>
        ) : null}
        <p className={styles.billingNote}>{plan.billingNote}</p>
        <div className={styles.rule} aria-hidden="true" />
        <p className={styles.priceCardDescription}>
          {priced ? "Secure checkout. The selected billing period is shown before payment." : "No implementation begins before you approve the scope."}
        </p>
      </div>

      <ul className={styles.features} aria-label={`${plan.cardTitle} includes`}>
        {plan.features.map((feature, index) => (
          <li key={feature} className={styles.feature}>
            <span className={styles.featureIcon} aria-hidden="true">
              {index === 0 ? <Layers3 /> : <Check />}
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
