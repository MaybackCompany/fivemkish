import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CircleAlert,
  Gauge,
  Layers3,
  ShieldCheck,
} from "@/components/icons";
import { localizedPath } from "@/lib/member-navigation";
import {
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
} from "@/lib/seo-meta";
import { PublicServicesShell } from "@/app/[locale]/services/PublicServicesShell";
import styles from "./SampleAudit.module.css";

interface Props {
  params: Promise<{ locale: string }>;
}

const title = "Sample FiveM Server X-Ray";
const description =
  "See how a FiveMCoach server review turns project context into a prioritized, practical next-step plan.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  return {
    title,
    description,
    alternates: pageAlternates(locale, "/sample-audit"),
    openGraph: {
      title,
      description,
      type: "website",
      url: localeUrl(locale, "/sample-audit"),
      images: defaultOgImages(title),
    },
  };
}

const findings = [
  {
    icon: Layers3,
    label: "Resource order",
    status: "Needs attention",
    detail:
      "Two inventory resources are shown loading before the framework bridge they depend on.",
  },
  {
    icon: Gauge,
    label: "Performance budget",
    status: "Review next",
    detail:
      "Profile the busiest player flow before removing scripts or changing server configuration.",
  },
  {
    icon: ShieldCheck,
    label: "Access boundaries",
    status: "Validate",
    detail:
      "Confirm privileged events on the server and test the permission path with a non-admin account.",
  },
] as const;

export default async function SampleAuditPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  return (
    <PublicServicesShell>
      <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="sample-audit-title">
        <p className={styles.eyebrow}>Sample server X-Ray</p>
        <h1 id="sample-audit-title">
          See how project context becomes a <span className={styles.highlight}>clear next step.</span>
        </h1>
        <p className={styles.intro}>
          This is an illustrative, anonymized example. It shows the structure of a FiveMCoach
          review, not measured results from a real server.
        </p>
      </section>

      <section className={styles.report} aria-labelledby="report-title">
        <header className={styles.reportHeader}>
          <div>
            <p className={styles.reportKicker}>Illustrative project</p>
            <h2 id="report-title">Qbox migration review</h2>
          </div>
          <span className={styles.sampleBadge}>Sample</span>
        </header>

        <div className={styles.summaryGrid}>
          <article>
            <Activity aria-hidden="true" />
            <span>Current objective</span>
            <strong>Stabilize inventory after migration</strong>
          </article>
          <article>
            <CircleAlert aria-hidden="true" />
            <span>Primary blocker</span>
            <strong>Dependency and startup order</strong>
          </article>
          <article>
            <ArrowRight aria-hidden="true" />
            <span>Recommended first move</span>
            <strong>Map the resource chain before editing code</strong>
          </article>
        </div>

        <div className={styles.findings}>
          <div className={styles.findingsHeading}>
            <p>Prioritized findings</p>
            <span>Ordered by what should be verified first</span>
          </div>
          {findings.map((finding, index) => (
            <article key={finding.label} className={styles.finding}>
              <span className={styles.findingIndex}>{String(index + 1).padStart(2, "0")}</span>
              <span className={styles.findingIcon}><finding.icon aria-hidden="true" /></span>
              <div>
                <div className={styles.findingTitle}>
                  <h3>{finding.label}</h3>
                  <span>{finding.status}</span>
                </div>
                <p>{finding.detail}</p>
              </div>
            </article>
          ))}
        </div>

        <footer className={styles.reportFooter}>
          <div>
            <p>Want this level of direction for your own build?</p>
            <span>Start with the free checkup or compare FiveMCoach plans.</span>
          </div>
          <div className={styles.actions}>
            <Link href={localizedPath(locale, "/checkup")} className={styles.secondaryAction}>
              Run the free checkup
            </Link>
            <Link href={localizedPath(locale, "/plans/membership")} className={styles.primaryAction}>
              See membership
            </Link>
          </div>
        </footer>
      </section>
      </main>
    </PublicServicesShell>
  );
}
