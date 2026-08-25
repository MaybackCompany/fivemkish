import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeEuro,
  CalendarClock,
  Link2,
  ShieldCheck,
  Users,
} from "@/components/icons";
import { LOCALE_META } from "@/i18n/config";
import {
  AFFILIATE_COMMISSION_RATE,
  PAYOUT_THRESHOLD_MINOR,
} from "@/lib/affiliates";
import { ORG_ID, SITE_URL, WEBSITE_ID } from "@/lib/brand";
import { buildBreadcrumb, buildWebPage, serializeJsonLd } from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import { getSession } from "@/lib/permissions";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  publicPageRobots,
} from "@/lib/seo-meta";
import styles from "../_acquisition/Acquisition.module.css";

interface PageProps {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveMCoach Affiliate Program";
const COMMISSION_PERCENT = `${Math.round(AFFILIATE_COMMISSION_RATE * 100)}%`;
const PAYOUT_THRESHOLD_LABEL = formatMinorUnits(PAYOUT_THRESHOLD_MINOR, "EUR");
const DESCRIPTION = `Recommend FiveMCoach to the right builders and earn ${COMMISSION_PERCENT} recurring commission on eligible referred payments.`;

const FAQS = [
  {
    q: "How much commission can an affiliate earn?",
    a: `The program pays ${COMMISSION_PERCENT} recurring commission on eligible payments from referred members. Refunded payments do not earn commission.`,
  },
  {
    q: "When are payouts available?",
    a: `Eligible balances are reviewed through the monthly payout process after one earning-currency balance reaches the 5,000-minor-unit threshold. That is ${PAYOUT_THRESHOLD_LABEL} for EUR earnings.`,
  },
  {
    q: "Is the affiliate dashboard public?",
    a: "No. The program page is public, but referral codes, earnings, conversions, payout details and personal metrics require an authenticated account.",
  },
  {
    q: "Does an affiliate link promise a customer discount?",
    a: "No. An affiliate link attributes an eligible referral. It does not create a customer discount unless a separate, valid promotion is shown at checkout.",
  },
] as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const url = localeUrl(locale, "/affiliates");

  return {
    title: `${TITLE} | FiveMCoach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/affiliates"),
    robots: publicPageRobots(locale, "/affiliates"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      type: "website",
      url,
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function AffiliatesPage({ params }: PageProps) {
  const locale = normalizeLocale((await params).locale);
  const canonicalUrl = localeUrl("en", "/affiliates");
  const dashboardHref = localizedPath(locale, "/affiliates/dashboard");
  const signInHref = `${localizedPath(locale, "/sign-in")}?callbackUrl=${encodeURIComponent(dashboardHref)}`;
  const session = await getSession();
  const openDashboardHref = session?.user?.id ? dashboardHref : signInHref;

  const schemas = [
    buildWebPage({
      id: `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: TITLE,
      isPartOfId: WEBSITE_ID,
      aboutId: ORG_ID,
      inLanguage: "en",
      speakableSelectors: ["h1", ".affiliate-summary"],
    }),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}/` },
      { name: "Affiliates", item: canonicalUrl },
    ]),
  ];

  return (
    <main id="main-content" className={styles.page}>
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}

      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <p className={styles.eyebrow}>FIVEMCOACH AFFILIATES</p>
            <h1 className={styles.title}>
              Recommend the right path. <span className={styles.highlight}>Earn recurring commission.</span>
            </h1>
            <p className={`${styles.lede} affiliate-summary`}>
              Share FiveMCoach with builders who can genuinely use it. You earn {COMMISSION_PERCENT} recurring
              commission on eligible referred payments, with transparent attribution inside your private dashboard.
            </p>
            <div className={styles.actions}>
              <Link className={styles.primaryAction} href={signInHref}>
                Join or sign in
              </Link>
              <Link className={styles.secondaryAction} href={openDashboardHref}>
                Open dashboard
              </Link>
            </div>
          </div>

          <div className={styles.metricPanel} aria-label="Affiliate program terms">
            <div className={styles.metric}>
              <span className={styles.metricIcon}><BadgeEuro aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>{COMMISSION_PERCENT} recurring</strong>
                <span>On eligible payments from referred members.</span>
              </div>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricIcon}><CalendarClock aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>Monthly payout process</strong>
                <span>Requests open when one earning-currency balance reaches the configured threshold.</span>
              </div>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricIcon}><ShieldCheck aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>Private reporting</strong>
                <span>Your referral code, conversions, earnings and payout details stay behind authentication.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.softSection}`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.eyebrow}>HOW IT WORKS</p>
              <h2 className={styles.sectionTitle}>A clear link from recommendation to payout.</h2>
            </div>
            <p className={styles.sectionCopy}>
              Recommend FiveMCoach where it is relevant. The dashboard keeps attribution and payout information in
              one authenticated place.
            </p>
          </div>
          <div className={styles.steps}>
            <article className={styles.step}>
              <span className={styles.stepIcon}><Users aria-hidden="true" /></span>
              <h3>Join with your account</h3>
              <p>Sign in, open the affiliate dashboard and use the referral link assigned to your account.</p>
            </article>
            <article className={styles.step}>
              <span className={styles.stepIcon}><Link2 aria-hidden="true" /></span>
              <h3>Share with context</h3>
              <p>Recommend the relevant plan to builders who are actively working on a FiveM project.</p>
            </article>
            <article className={styles.step}>
              <span className={styles.stepIcon}><BadgeEuro aria-hidden="true" /></span>
              <h3>Track eligible commission</h3>
              <p>Review referrals, eligible recurring commission and payout status from your private dashboard.</p>
            </article>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.eyebrow}>PROGRAM FAQ</p>
              <h2 className={styles.sectionTitle}>Know the terms before you share.</h2>
            </div>
            <p className={styles.sectionCopy}>Program terms are shown without exposing any affiliate member data.</p>
          </div>
          <div className={styles.faqGrid}>
            {FAQS.map((faq) => (
              <details className={styles.faqItem} key={faq.q}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
