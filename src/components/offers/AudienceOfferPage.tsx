import { Braces, Check, CircleHelp, Compass, ShieldCheck } from "@/components/icons";
import Link from "next/link";
import { localizedPath } from "@/lib/member-navigation";
import {
  PUBLIC_PLAN_PAGES,
  type AudienceOfferPageConfig,
  type PublicPlanId,
} from "@/lib/offer-pages";
import styles from "./OfferPage.module.css";

const cardIcons = [CircleHelp, Compass, Braces] as const;

function annualEquivalent(planId: PublicPlanId) {
  const value = PUBLIC_PLAN_PAGES[planId].price?.annualEquivalentMonthlyMinor;
  return value == null ? null : `€${(value / 100).toFixed(2)}/month equivalent`;
}

function RecommendedOffer({
  planId,
  locale,
  config,
}: {
  planId: PublicPlanId;
  locale: string;
  config: AudienceOfferPageConfig;
}) {
  const plan = PUBLIC_PLAN_PAGES[planId];
  const price = annualEquivalent(planId);

  return (
    <article className={styles.recommendedOffer}>
      <div className={styles.recommendedOfferSummary}>
        <p className={styles.offerLabel}>Recommended starting point</p>
        <h3>{plan.cardTitle}</h3>
        <p>{plan.cardDescription}</p>
        {price ? <div className={styles.offerPrice}>From {price}</div> : null}
        <Link
          href={localizedPath(
            locale,
            `${plan.path}?path=${config.audiencePath}&source=audience-${config.id}`,
          )}
          className={styles.primaryButton}
          data-marketing-event="content_cta_click"
          data-event-destination={plan.path}
          data-event-placement="audience-recommended-offer"
          data-event-source={`audience-${config.id}`}
          data-event-audience={config.audiencePath}
        >
          Explore {plan.cardTitle}
        </Link>
      </div>
      <div className={styles.recommendedOfferBenefits}>
        <p className={styles.offerLabel}>What this starting point includes</p>
        <ul className={styles.list}>
          {plan.features.slice(0, 4).map((feature) => (
            <li key={feature}><Check aria-hidden="true" />{feature}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export function AudienceOfferPage({ config, locale }: { config: AudienceOfferPageConfig; locale: string }) {
  return (
    <main id="main-content" className={`${styles.page} ${styles.audiencePage}`}>
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>{config.eyebrow}</p>
          <h1 className={styles.title}>
            {config.title}{" "}<br />
            <span className={styles.highlight}>{config.highlightedTitle}</span>
          </h1>
          <p className={styles.lede}>{config.description}</p>
          <div className={`${styles.answer} ${styles.narrow}`} data-answer-first>
            <strong>In short: </strong>{config.answer}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionSoft}`} aria-labelledby={`${config.id}-friction-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>WHY PROJECTS GET STUCK</p>
            <h2 id={`${config.id}-friction-title`}>The problem is rarely a lack of information.</h2>
            <p>It is knowing what applies to your project and what deserves attention next.</p>
          </div>
          <div className={styles.cardsGrid}>
            {config.frictions.map((item, index) => {
              const Icon = cardIcons[index] ?? CircleHelp;
              return (
                <article className={styles.infoCard} key={item.title}>
                  <span className={styles.featureIcon} aria-hidden="true"><Icon /></span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby={`${config.id}-outcomes-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>WHAT CHANGES</p>
            <h2 id={`${config.id}-outcomes-title`}>{config.highlightedTitle}</h2>
          </div>
          <div className={styles.cardsGrid}>
            {config.outcomes.map((item) => (
              <article className={styles.infoCard} key={item.title}>
                <span className={styles.featureIcon} aria-hidden="true"><ShieldCheck /></span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionSoft}`} aria-labelledby={`${config.id}-plans-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>YOUR RECOMMENDED START</p>
            <h2 id={`${config.id}-plans-title`}>Begin with one complete path for the work ahead.</h2>
            <p>Membership is the primary starting point for this audience. Review the offer before continuing to checkout.</p>
          </div>
          <RecommendedOffer planId={config.primaryPlan} locale={locale} config={config} />
          <div className={styles.escalationNote}>
            <p>{config.customLine}</p>
            <Link
              href={localizedPath(locale, PUBLIC_PLAN_PAGES.enterprise.path)}
              data-marketing-event="content_cta_click"
              data-event-destination={PUBLIC_PLAN_PAGES.enterprise.path}
              data-event-placement="audience-escalation"
              data-event-source={`audience-${config.id}`}
              data-event-audience={config.audiencePath}
            >
              Explore scoped execution
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby={`${config.id}-faq-title`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>FAQ</p>
            <h2 id={`${config.id}-faq-title`}>Choose with clear expectations.</h2>
          </div>
          <div className={styles.faqList}>
            {config.faqs.map((item) => (
              <details className={styles.faq} key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
