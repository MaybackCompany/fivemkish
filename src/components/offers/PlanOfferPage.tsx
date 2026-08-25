import { Check, CircleDot, ShieldCheck } from "@/components/icons";
import Link from "next/link";
import { localizedPath } from "@/lib/member-navigation";
import type { PublicPlanPage } from "@/lib/offer-pages";
import type { AudiencePath } from "@/lib/audience-path";
import { enterpriseApplicationHref, planCheckoutHref } from "@/lib/checkout-destinations";
import { SinglePlanPricing } from "./SinglePlanPricing";
import styles from "./OfferPage.module.css";

export function PlanOfferPage({
  plan,
  locale,
  audiencePath = "server_owner",
  source,
}: {
  plan: PublicPlanPage;
  locale: string;
  audiencePath?: AudiencePath;
  source?: string;
}) {
  const monthlyDestination = plan.id === "enterprise"
    ? undefined
    : planCheckoutHref(plan.id, "monthly", audiencePath, source ?? `plan-${plan.id}`);
  const annualDestination = plan.id === "enterprise"
    ? undefined
    : planCheckoutHref(plan.id, "yearly", audiencePath, source ?? `plan-${plan.id}`);
  const customDestination = plan.id === "enterprise"
    ? enterpriseApplicationHref(audiencePath, source ?? "plan-enterprise")
    : undefined;
  const closingDestination = annualDestination ?? customDestination ?? monthlyDestination;

  return (
    <main id="main-content" className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>{plan.eyebrow}</p>
          <h1 className={styles.title}>
            {plan.title}{" "}<br />
            <span className={styles.highlight}>{plan.highlightedTitle}</span>
          </h1>
          <p className={styles.lede} data-answer-first>{plan.description}</p>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionSoft}`} aria-labelledby={`${plan.id}-price-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>ONE PLAN. ONE CLEAR NEXT STEP.</p>
            <h2 id={`${plan.id}-price-title`}>
              {plan.price ? "Choose the billing period that fits your build." : "Start with a clearly scoped conversation."}
            </h2>
            <p>{plan.price ? "Compare the monthly path with the annual commitment before checkout." : plan.cardDescription}</p>
          </div>
          <SinglePlanPricing
            plan={plan}
            audiencePath={audiencePath}
            source={source ?? `plan-${plan.id}`}
            monthlyHref={monthlyDestination ? localizedPath(locale, monthlyDestination) : undefined}
            annualHref={annualDestination ? localizedPath(locale, annualDestination) : undefined}
            customHref={customDestination ? localizedPath(locale, customDestination) : undefined}
          />
        </div>
      </section>

      <section className={styles.section} aria-labelledby={`${plan.id}-fit-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>FIT AND EXPECTATIONS</p>
            <h2 id={`${plan.id}-fit-title`}>Know what you are choosing before you continue.</h2>
          </div>
          <div className={styles.detailsGrid}>
            <article className={styles.detailCard}>
              <h3>Best for</h3>
              <ul className={styles.list}>
                {plan.bestFor.map((item) => <li key={item}><Check aria-hidden="true" />{item}</li>)}
              </ul>
            </article>
            <article className={styles.detailCard}>
              <h3>What happens next</h3>
              <ul className={styles.list}>
                {plan.nextSteps.map((item) => <li key={item}><CircleDot aria-hidden="true" />{item}</li>)}
              </ul>
            </article>
            <article className={styles.detailCard}>
              <h3>Clear boundaries</h3>
              <ul className={styles.list}>
                {plan.boundaries.map((item) => <li key={item}><ShieldCheck aria-hidden="true" />{item}</li>)}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionSoft}`} aria-labelledby={`${plan.id}-faq-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>FAQ</p>
            <h2 id={`${plan.id}-faq-title`}>Clear access, scope, and next steps.</h2>
          </div>
          <div className={styles.faqList}>
            {plan.faqs.map((item) => (
              <details className={styles.faq} key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.narrow} ${styles.closing}`}>
          <p className={styles.eyebrow}>YOUR NEXT STEP</p>
          <h2>{plan.highlightedTitle}</h2>
          <p>{plan.decisionLine}</p>
          {closingDestination ? (
            <Link
              href={localizedPath(locale, closingDestination)}
              className={styles.primaryButton}
              data-marketing-event="select_plan"
              data-event-offer={plan.publicName}
              data-event-billing={plan.id === "enterprise" ? "custom" : "yearly"}
              data-event-placement="plan-closing"
              data-event-source={source ?? `plan-${plan.id}`}
              data-event-audience={audiencePath}
            >
              {plan.ctaLabel}
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
