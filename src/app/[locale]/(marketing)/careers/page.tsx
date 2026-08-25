import { IconArrowRight, IconBook, IconCode, IconMessageCircle } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { TalentInquiryForm } from "@/components/company/InquiryForms";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, pageRobots, SITE_URL } from "@/lib/seo-meta";
import styles from "../company-pages.module.css";

type Props = { params: Promise<{ locale: string }> };
const TITLE = "Careers at FiveMCoach";
const DESCRIPTION = "Learn how FiveMCoach evaluates future educators, developers, reviewers, and community collaborators.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return { title: TITLE, description: DESCRIPTION, alternates: pageAlternates(locale, "/careers"), robots: pageRobots(locale, "/careers"), openGraph: { title: TITLE, description: DESCRIPTION, url: localeUrl(locale, "/careers"), images: defaultOgImages(TITLE) } };
}

export default async function CareersPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "Careers", path: "/careers" }]);
  const pageLd = { "@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE_URL}/careers#webpage`, url: `${SITE_URL}/careers`, name: TITLE, description: DESCRIPTION, about: { "@id": `${SITE_URL}/#organization` } };

  return <main id="main-content" className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageLd) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
    <section className={styles.hero}><div className={styles.wrap}><nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={localizedPath(locale, "/")}>Home</Link><span aria-hidden="true">/</span><span aria-current="page">Careers</span></nav><div className={styles.heroGrid}><div><p className={styles.eyebrow}>CAREERS AT FIVEMCOACH</p><h1>Help FiveM builders make better decisions.</h1></div><div><p className={styles.heroLead}>We are not advertising fixed openings today. We still want to know exceptional people who can teach, review, build, or support FiveM work with patience and precision.</p><div className={styles.actions}><Link className={styles.primary} href="#talent-form-heading">Join the talent network <IconArrowRight aria-hidden="true" /></Link></div></div></div></div></section>
    <section className={styles.section} aria-labelledby="areas-heading"><div className={styles.wrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>FUTURE COLLABORATORS</p><h2 id="areas-heading">Where your experience could fit.</h2><p>These are areas of interest, not current job listings or promises of paid work.</p></div><div className={styles.grid3}><article className={styles.card}><span className={styles.icon}><IconBook aria-hidden="true" /></span><h3>Educators</h3><p>People who can turn complicated FiveM concepts into accurate, practical lessons without hiding the hard parts.</p></article><article className={styles.card}><span className={styles.icon}><IconCode aria-hidden="true" /></span><h3>Developers and reviewers</h3><p>Builders who can diagnose real projects, explain tradeoffs, and review Lua, framework, database, or frontend work.</p></article><article className={styles.card}><span className={styles.icon}><IconMessageCircle aria-hidden="true" /></span><h3>Community and support</h3><p>Patient operators who can understand context, communicate clearly, and help members move toward the next useful step.</p></article></div></div></section>
    <section className={`${styles.section} ${styles.soft}`} aria-labelledby="signal-heading"><div className={styles.wrap}><div className={styles.careerSplit}><div className={styles.sectionHeading}><p className={styles.eyebrow}>HOW WE MAY WORK TOGETHER</p><h2 id="signal-heading">Evidence before titles.</h2><p>Potential relationships may be freelance, a one-off project, or a future role. None of these routes promises employment or paid work.</p></div><ul className={styles.criteriaList}><li><strong>Show the work.</strong><span>Published resources, shipped projects, lessons, reviews, or community outcomes.</span></li><li><strong>Explain your decisions.</strong><span>Strong collaborators can make technical tradeoffs understandable.</span></li><li><strong>Respect the context.</strong><span>Patient, accurate communication matters as much as raw FiveM knowledge.</span></li></ul></div></div></section>
    <section className={styles.section} aria-labelledby="talent-form-heading"><div className={styles.narrowWrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>TALENT NETWORK</p><h2 id="talent-form-heading">Send your strongest evidence.</h2><p>Keep it concise. We review the work itself before requesting a CV or a longer application.</p></div><div className={styles.formShell}><TalentInquiryForm /></div></div></section>
  </main>;
}
