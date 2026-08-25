import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail, Search, Stethoscope, Users } from "@/components/icons";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { LOCALE_META } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, publicPageRobots } from "@/lib/seo-meta";
import { AuditForm } from "./AuditForm";
import styles from "../Diagnostics.module.css";

// /audit — route chooser for the answer-based Checkup, the approved Server
// X-Ray, and recurring VIP guidance.

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveM Server Audit by FiveMCoach";
const DESCRIPTION =
  "Compare the free answer-based Server Checkup, the manual FiveM Server X-Ray, and recurring FiveMCoach guidance.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/audit"),
    robots: publicPageRobots(locale, "/audit"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/audit"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

const EXPERT_OPTIONS: { icon: typeof Search; title: string; body: string; cta: string; href: string }[] = [
  {
    icon: Search,
    title: "FiveM Server X-Ray",
    body: "The FiveMCoach team reviews performance, resource layout, configuration, and security, then returns a prioritized written action plan.",
    cta: "Review Server X-Ray",
    href: "/server-xray",
  },
  {
    icon: Users,
    title: "Ongoing guided reviews",
    body: "VIP adds recurring reviews, private mentorship calls, and direct guidance while you keep ownership of the work.",
    cta: "Review VIP",
    href: "/plans/vip",
  },
];

export default async function AuditPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Server Audit", path: "/audit" },
  ]);

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <main id="main-content" className={styles.main}>
        <section className={styles.hero}>
          <div className={`${styles.container} ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Server Audit</p>
              <h1 className={styles.heroTitle}>
                Choose how to <span className={styles.highlight}>review</span> your FiveM server.
              </h1>
              <p className={styles.lede}>
                Start with an answer-based self-check, review the manual Server X-Ray scope, or
                compare recurring guidance. Only the X-Ray includes inspection of your actual stack.
              </p>
              <div className={styles.heroNote} aria-label="Review options">
                <span><CheckCircle2 aria-hidden="true" /> Answer-based self-check</span>
                <span><CheckCircle2 aria-hidden="true" /> Manual Server X-Ray</span>
                <span><CheckCircle2 aria-hidden="true" /> Routing summary by email</span>
              </div>
            </div>

            <aside className={styles.panel} aria-label="Choose your diagnostic path">
              <div className={styles.panelHeader}>
                <span className={styles.panelLabel}>Diagnostic routing</span>
                <span className={styles.statusDot} aria-hidden="true" />
              </div>
              <ol className={styles.signalList}>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>01</span>
                  <span><strong>Check the symptoms</strong><span>Run the free 6-question Checkup first.</span></span>
                </li>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>02</span>
                  <span><strong>Inspect the actual stack</strong><span>Choose a one-time or ongoing team review.</span></span>
                </li>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>03</span>
                  <span><strong>Choose a review path</strong><span>Compare a planning indicator, manual inspection, or ongoing guidance.</span></span>
                </li>
              </ol>
            </aside>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionIntro}>
              <p className={styles.sectionEyebrow}>Choose the right depth</p>
              <h2 className={styles.sectionTitle}>Start with the lightest diagnostic that answers your question.</h2>
              <p className={styles.sectionCopy}>
                Use the self-check for an immediate read. Choose an expert path when the team needs
                to inspect your actual server and turn the findings into a written fix list.
              </p>
            </div>
            <div className={styles.pathGrid}>
              <article className={styles.primaryCard}>
                <span className={styles.iconTile}><Stethoscope aria-hidden="true" strokeWidth={1.5} /></span>
                <h3 className={styles.cardTitle}>The free path: run the Server Checkup now</h3>
                <p className={styles.cardBody}>
                  Answer six questions and use a transparent planning heuristic to review your
                  stack, possible risks, and an appropriate next route. It is not a technical inspection.
                </p>
                <Link href={localizedPath(locale, "/checkup")} className={styles.primaryAction}>
                  Run the free Server Checkup
                  <CtaIndicator />
                </Link>
              </article>

              <div className={styles.expertGrid}>
              {EXPERT_OPTIONS.map((option) => (
                <article key={option.title} className={styles.card}>
                  <span className={styles.iconTile}><option.icon aria-hidden="true" strokeWidth={1.5} /></span>
                  <h3 className={styles.cardTitle}>{option.title}</h3>
                  <p className={styles.cardBody}>{option.body}</p>
                  <Link
                    href={localizedPath(locale, option.href)}
                    className={styles.inlineAction}
                  >
                    {option.cta}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </article>
              ))}
              </div>
            </div>
          </div>
        </section>

        <section className={`${styles.formSection} ${styles.sectionMuted}`}>
          <div className={`${styles.container} ${styles.formLayout}`}>
            <div className={styles.formIntro}>
              <span className={styles.iconTile}><Mail aria-hidden="true" strokeWidth={1.5} /></span>
              <p className={styles.sectionEyebrow}>Answer-based routing</p>
              <h2 className={styles.sectionTitle}>Want a routing summary by email?</h2>
              <p className={styles.sectionCopy}>
                Answer five questions and receive an answer-based routing summary. This planning
                heuristic is not a technical inspection, personalized advice, or an outcome prediction.
              </p>
            </div>
            <AuditForm />
          </div>
        </section>
      </main>
    </div>
  );
}
