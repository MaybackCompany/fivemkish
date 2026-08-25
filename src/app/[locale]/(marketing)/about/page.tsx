import { IconArrowRight, IconBooks, IconChecklist, IconCode, IconUsers } from "@tabler/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FOUNDER_PROFILE, PROVENANCE } from "@/lib/brand";
import { OPERATORS } from "@/data/operators";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, pageRobots, SITE_URL } from "@/lib/seo-meta";
import styles from "../company-pages.module.css";

type Props = { params: Promise<{ locale: string }> };

const TITLE = "About FiveMCoach";
const DESCRIPTION = "Learn who operates FiveMCoach, how its education, guidance, audits, and implementation work fit together, and where the team's FiveM experience comes from.";
const PROJECT_TEAM = OPERATORS.filter(({ id }) => ["kishi", "red", "cruze"].includes(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/about"),
    robots: pageRobots(locale, "/about"),
    openGraph: { title: TITLE, description: DESCRIPTION, url: localeUrl(locale, "/about"), images: defaultOgImages(TITLE) },
  };
}

export default async function AboutPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "About", path: "/about" }]);
  const aboutLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${SITE_URL}/about#webpage`,
    url: `${SITE_URL}/about`,
    name: TITLE,
    description: DESCRIPTION,
    about: { "@id": `${SITE_URL}/#organization` },
    mainEntity: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <main id="main-content" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={localizedPath(locale, "/")}>Home</Link><span aria-hidden="true">/</span><span aria-current="page">About</span></nav>
          <div className={styles.heroGrid}>
            <div><p className={styles.eyebrow}>ABOUT FIVEMCOACH</p><h1>Know what to do next. Then build it properly.</h1></div>
            <div><p className={styles.heroLead}>FiveMCoach helps FiveM server owners and developers replace scattered advice with a clear path, practical resources, and experienced support.</p><div className={styles.actions}><Link className={styles.primary} href={localizedPath(locale, "/checkup")}>Find your next step <IconArrowRight aria-hidden="true" /></Link><Link className={styles.secondary} href={localizedPath(locale, "/contact")}>Contact the team</Link></div></div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.proofSection}`} aria-labelledby="experience-heading">
        <div className={styles.wrap}>
          <div className={styles.proofHeading}><div><p className={styles.eyebrow}>{PROVENANCE.toUpperCase()}</p><h2 id="experience-heading">Choose the support level that matches the work.</h2></div><p>FiveMCoach separates self-directed learning, private guidance, and qualified implementation into three clear support levels.</p></div>
          <dl className={styles.metrics}><div><dt>{PUBLIC_PLAN_PAGES.membership.publicName}</dt><dd>self-directed learning and support</dd></div><div><dt>{PUBLIC_PLAN_PAGES.vip.publicName}</dt><dd>private project guidance</dd></div><div><dt>{PUBLIC_PLAN_PAGES.enterprise.publicName}</dt><dd>qualified scoped implementation</dd></div></dl>
          <p className={styles.note}>These are the current FiveMCoach support levels. <Link href={localizedPath(locale, "/plans")}>See plan details and boundaries.</Link></p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="story-heading"><div className={styles.wrap}><div className={styles.storyGrid}><div><p className={styles.eyebrow}>WHY FIVEMCOACH EXISTS</p><h2 id="story-heading">Real projects stop matching the tutorial.</h2></div><div><p>FiveM builders rarely need another disconnected answer. They need help understanding which problem matters first, how the stack changes the answer, and when to keep learning versus escalate.</p><p>FiveMCoach organizes product guidance, support, community context, and qualified implementation into clearer education and decisions — without pretending every project needs the same solution.</p></div></div></div></section>

      <section className={`${styles.section} ${styles.soft}`} aria-labelledby="principles-heading"><div className={styles.wrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>HOW WE WORK</p><h2 id="principles-heading">Clarity before commitment.</h2></div><div className={styles.grid3}><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconChecklist aria-hidden="true" /></span><h3>Context before recipes</h3><p>The framework, resources, stage, constraints, and objective change what the correct answer looks like.</p></article><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconBooks aria-hidden="true" /></span><h3>Direction before purchase</h3><p>The useful next step may be a lesson, a checkup, community context, private guidance, or nothing new at all.</p></article><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconCode aria-hidden="true" /></span><h3>Scope before implementation</h3><p>Hands-on work starts only after the outcome, boundaries, access, timing, and price are understood.</p></article></div></div></section>

      <section className={styles.section} aria-labelledby="founder-heading">
        <div className={styles.wrap}>
          <article className={styles.profile}>
            <Image src="/landing-v2-assets/operators/kishi.webp" alt="Kishi, founder and lead mentor at FiveMCoach" width={500} height={500} className={styles.profileImage} />
            <div><p className={styles.eyebrow}>RESPONSIBLE FOUNDER, TEAM-BACKED OPERATION</p><h2 id="founder-heading">Kishi</h2><p>{FOUNDER_PROFILE.bio}</p><Link className={styles.cardLink} href={localizedPath(locale, "/authors/kishi")}>Read Kishi&apos;s profile and guides <IconArrowRight aria-hidden="true" /></Link></div>
          </article>
        </div>
      </section>

      <section className={`${styles.section} ${styles.soft}`} aria-labelledby="project-team-heading">
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>PROJECT TEAM</p>
            <h2 id="project-team-heading">The people building FiveMCoach.</h2>
            <p>Kishi, RED, Cruze, and other project collaborators contribute education, development, technical review, and implementation work.</p>
          </div>
          <div className={styles.grid3}>
            {PROJECT_TEAM.map((operator) => (
              <article className={`${styles.card} ${styles.teamCard}`} key={operator.id}>
                <Image src={operator.img} alt={`${operator.name}, ${operator.title}`} width={72} height={72} className={styles.teamImage} />
                <p className={styles.eyebrow}>{operator.role}</p>
                <h3>{operator.name}</h3>
                <p>{operator.title}</p>
                <p>{operator.creds}</p>
                {operator.profileUrl ? (
                  <a className={styles.cardLink} href={operator.profileUrl} target="_blank" rel="noopener noreferrer">
                    Open FiveM Lua GPT <IconArrowRight aria-hidden="true" />
                  </a>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="model-heading">
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}><p className={styles.eyebrow}>WHAT WE DO</p><h2 id="model-heading">One system, three levels of help.</h2><p>Start by owning the work, add private context when needed, or qualify a clearly defined implementation scope.</p></div>
          <div className={styles.grid3}>
            <article className={styles.card}><span className={styles.icon}><IconBooks aria-hidden="true" /></span><h3>Learn and build</h3><p>School paths, practical resources, community, and standard support for people who want to keep ownership of the work.</p><Link className={styles.cardLink} href={localizedPath(locale, "/plans/membership")}>Explore Membership <IconArrowRight aria-hidden="true" /></Link></article>
            <article className={styles.card}><span className={styles.icon}><IconUsers aria-hidden="true" /></span><h3>Build with guidance</h3><p>Private onboarding, recurring calls, structured reviews, and project context while you continue building.</p><Link className={styles.cardLink} href={localizedPath(locale, "/plans/vip")}>Explore VIP <IconArrowRight aria-hidden="true" /></Link></article>
            <article className={styles.card}><span className={styles.icon}><IconCode aria-hidden="true" /></span><h3>Scope implementation</h3><p>Qualified projects with an agreed scope, deliverables, access, timing, and price before implementation starts.</p><Link className={styles.cardLink} href={localizedPath(locale, "/plans/enterprise")}>Explore Enterprise <IconArrowRight aria-hidden="true" /></Link></article>
          </div>
        </div>
      </section>

      <section className={styles.cta}><div className={`${styles.wrap} ${styles.ctaInner}`}><div><p className={styles.eyebrow}>START WITH CLARITY</p><h2>Bring the project you actually have.</h2><p>Answer six focused questions and get a practical starting point before choosing a plan.</p></div><Link className={styles.primary} href={localizedPath(locale, "/checkup")}>Run the free checkup <IconChecklist aria-hidden="true" /></Link></div></section>
    </main>
  );
}
