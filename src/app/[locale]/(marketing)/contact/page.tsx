import type { Metadata } from "next";
import { BriefcaseBusiness, Mail, MessageCircle } from "@/components/icons";
import { LOCALE_META } from "@/i18n/config";
import { DISCORD_INVITE_URL, ORG_ID, SITE_URL, WEBSITE_ID } from "@/lib/brand";
import { buildBreadcrumb, buildWebPage, serializeJsonLd } from "@/lib/jsonld";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  publicPageRobots,
} from "@/lib/seo-meta";
import styles from "../_acquisition/Acquisition.module.css";
import { ContactForm } from "./ContactForm";

interface PageProps {
  params: Promise<{ locale: string }>;
}

const TITLE = "Contact FiveMCoach";
const DESCRIPTION =
  "Contact FiveMCoach about membership, FiveM project help, server development, resources, training or a current account.";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const url = localeUrl(locale, "/contact");

  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/contact"),
    robots: publicPageRobots(locale, "/contact"),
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

export default function ContactPage() {
  const canonicalUrl = localeUrl("en", "/contact");
  const schemas = [
    buildWebPage({
      id: `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: TITLE,
      isPartOfId: WEBSITE_ID,
      aboutId: ORG_ID,
      inLanguage: "en",
      speakableSelectors: ["h1", ".contact-summary"],
    }),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}/` },
      { name: "Contact", item: canonicalUrl },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      "@id": `${canonicalUrl}#contact-page`,
      url: canonicalUrl,
      name: TITLE,
      description: DESCRIPTION,
      mainEntity: { "@id": ORG_ID },
    },
  ];

  return (
    <main className={styles.page}>
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}

      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.contactGrid}`}>
          <div>
            <p className={styles.eyebrow}>CONTACT FIVEMCOACH</p>
            <h1 className={styles.title}>
              Tell us what you are building and <span className={styles.highlight}>where you are stuck.</span>
            </h1>
            <p className={`${styles.lede} contact-summary`}>
              Use the form for membership questions, project inquiries and FiveM support. Share enough context for
              us to route the inquiry without asking you to repeat the basics.
            </p>
          </div>
          <div className={styles.metricPanel} aria-label="FiveMCoach contact details">
            <div className={styles.metric}>
              <span className={styles.metricIcon}><Mail aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>Email</strong>
                <span><a href="mailto:contact@fivemcoach.com">contact@fivemcoach.com</a></span>
              </div>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricIcon}><MessageCircle aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>Discord community</strong>
                <span><a href={DISCORD_INVITE_URL} rel="noreferrer">Join the FiveMCoach Discord</a></span>
              </div>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricIcon}><BriefcaseBusiness aria-hidden="true" /></span>
              <div className={styles.metricText}>
                <strong>Project inquiry</strong>
                <span>Describe the goal, current stage, budget and intended start date below.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.softSection}`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.eyebrow}>PROJECT CONTEXT</p>
              <h2 className={styles.sectionTitle}>Give us the information needed to route your inquiry.</h2>
            </div>
            <p className={styles.sectionCopy}>
              Name, email, project type and a short description are enough to start. Add more context only if it is
              useful; marketing consent is separate and optional.
            </p>
          </div>
          <ContactForm />
        </div>
      </section>
    </main>
  );
}
