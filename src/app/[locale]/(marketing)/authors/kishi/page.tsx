import {
  IconArrowRight,
  IconBooks,
  IconBrandDiscord,
  IconBrandYoutube,
  IconChecklist,
  IconCode,
  IconMail,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { POSTS } from "@/content/blog/posts";
import { FOUNDER_PROFILE, PROVENANCE } from "@/lib/brand";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { localizedPath } from "@/lib/member-navigation";
import {
  breadcrumbJsonLd,
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  pageRobots,
  SITE_URL,
} from "@/lib/seo-meta";
import styles from "./page.module.css";

export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

const BIO = FOUNDER_PROFILE.bio;

const WORK = [
  {
    title: "Education that survives real projects",
    description:
      "Practical paths for learning FiveM, Lua, frameworks, debugging, and the decisions tutorials leave out.",
    icon: IconBooks,
  },
  {
    title: "Audits and project direction",
    description:
      "Clear priorities for server stacks, performance, compatibility, launches, and Tebex operations.",
    icon: IconChecklist,
  },
  {
    title: "Scoped implementation",
    description:
      "Hands-on work with defined outcomes when guidance alone is not the right level of support.",
    icon: IconCode,
  },
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: "Kishi, Founder and Lead Mentor at FiveMCoach",
    description: BIO,
    alternates: pageAlternates(locale, "/authors/kishi"),
    robots: pageRobots(locale, "/authors/kishi"),
    openGraph: {
      type: "profile",
      title: "Kishi, Founder and Lead Mentor at FiveMCoach",
      description: BIO,
      url: localeUrl(locale, "/authors/kishi"),
      images: defaultOgImages("Kishi, Founder and Lead Mentor at FiveMCoach"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function KishiAuthorPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const articles = POSTS.filter(
    (post) => post.author.name === FOUNDER_PROFILE.name && post.heroImage?.startsWith("/"),
  )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3);

  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#kishi`,
    name: FOUNDER_PROFILE.name,
    url: `${SITE_URL}/authors/kishi`,
    jobTitle: FOUNDER_PROFILE.role,
    worksFor: { "@id": `${SITE_URL}/#organization` },
    image: { "@type": "ImageObject", url: FOUNDER_PROFILE.image },
    knowsAbout: FOUNDER_PROFILE.knowsAbout,
    description: BIO,
  };

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "Authors", path: "/authors" },
    { name: "Kishi", path: "/authors/kishi" },
  ]);

  return (
    <main id="main-content" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <section className={styles.hero}>
        <div className={styles.wrap}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href={localizedPath(locale, "/")}>Home</Link>
            <span aria-hidden="true">/</span>
            <Link href={localizedPath(locale, "/authors")}>Authors</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">About Kishi</span>
          </nav>

          <div className={styles.heroGrid}>
            <div className={styles.portraitCard}>
              <Image
                src="/landing-v2-assets/operators/kishi.webp"
                alt="Kishi, founder and lead mentor at FiveMCoach"
                width={720}
                height={900}
                priority
                className={styles.portrait}
              />
              <div className={styles.portraitCaption}>
                <span>Kishi</span>
                <span>Founder &amp; Lead Mentor</span>
              </div>
            </div>

            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>FOUNDER &amp; EDITORIAL LEAD</p>
              <h1>Practical FiveM guidance from someone who has built it.</h1>
              <p className={styles.lead}>{BIO}</p>
              <p className={styles.context}>
                FiveMCoach turns that operating experience into education, project
                direction, audits, and clearly scoped implementation.
              </p>
              <div className={styles.actions}>
                <Link className={styles.primaryAction} href={localizedPath(locale, "/checkup")}>
                  Run the free checkup <IconArrowRight aria-hidden="true" />
                </Link>
                <Link className={styles.secondaryAction} href={localizedPath(locale, "/contact")}>
                  Contact FiveMCoach
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.firstPerson} aria-label="A note from Kishi">
        <div className={styles.wrap}>
          <blockquote>
            “I built FiveMCoach because real projects rarely fail in the same clean order as a tutorial. My job is to help you understand what matters next — and explain why.”
          </blockquote>
          <p>— Kishi</p>
        </div>
      </section>

      <section className={styles.proof} aria-labelledby="experience-heading">
        <div className={`${styles.wrap} ${styles.proofGrid}`}>
          <div>
            <p className={styles.eyebrow}>{PROVENANCE.toUpperCase()}</p>
            <h2 id="experience-heading">Operating experience behind the guidance.</h2>
            <p className={styles.disclaimer}>FiveMCoach separates self-directed learning, private guidance, and implementation so each responsibility is visible before purchase.</p>
          </div>
          <dl className={styles.metrics}>
            <div><dt>{PUBLIC_PLAN_PAGES.membership.publicName}</dt><dd>learn and build</dd></div>
            <div><dt>{PUBLIC_PLAN_PAGES.vip.publicName}</dt><dd>build with guidance</dd></div>
            <div><dt>{PUBLIC_PLAN_PAGES.enterprise.publicName}</dt><dd>scope implementation</dd></div>
          </dl>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="work-heading">
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>WHAT KISHI WORKS ON</p>
            <h2 id="work-heading">Help at the level your project actually needs.</h2>
          </div>
          <div className={styles.workGrid}>
            {WORK.map(({ title, description, icon: Icon }) => (
              <article key={title} className={styles.workCard}>
                <span className={styles.iconBox}><Icon aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <div className={styles.expertise}>
            <span>Areas of expertise</span>
            <ul>
              {FOUNDER_PROFILE.knowsAbout.map((subject) => <li key={subject}>{subject}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="editorial-heading">
        <div className={styles.wrap}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>EDITORIAL PRINCIPLES</p>
            <h2 id="editorial-heading">Useful guidance needs visible boundaries.</h2>
          </div>
          <div className={styles.workGrid}>
            <article className={styles.workCard}><span>01</span><h3>Use practical evidence</h3><p>Examples come from real FiveM workflows, public sources, and reproducible technical behavior.</p></article>
            <article className={styles.workCard}><span>02</span><h3>Separate fact from judgment</h3><p>Official policy, operating experience, recommendations, and commercial relationships are labeled differently.</p></article>
            <article className={styles.workCard}><span>03</span><h3>Maintain what remains public</h3><p>Dates, authorship, references, and changed platform behavior stay visible so readers can judge recency.</p></article>
          </div>
        </div>
      </section>

      {articles.length > 0 && (
        <section className={styles.section} aria-labelledby="articles-heading">
          <div className={styles.wrap}>
            <div className={styles.sectionHeadingRow}>
              <div className={styles.sectionHeading}>
                <p className={styles.eyebrow}>WRITTEN BY KISHI</p>
                <h2 id="articles-heading">Start with a practical guide.</h2>
              </div>
              <Link className={styles.textLink} href={localizedPath(locale, "/blog")}>
                View all articles <IconArrowRight aria-hidden="true" />
              </Link>
            </div>
            <div className={styles.articleGrid}>
              {articles.map((post) => (
                <article key={post.slug} className={styles.articleCard}>
                  <Link href={localizedPath(locale, `/blog/${post.slug}`)} aria-label={`Read ${post.title}`}>
                    <Image src={post.heroImage!} alt="" width={800} height={450} className={styles.articleImage} />
                  </Link>
                  <div className={styles.articleBody}>
                    <div className={styles.articleMeta}><span>{post.category}</span><span>{post.readingTime} min read</span></div>
                    <h3><Link href={localizedPath(locale, `/blog/${post.slug}`)}>{post.title}</Link></h3>
                    <p>{post.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className={styles.connect} aria-labelledby="connect-heading">
        <div className={`${styles.wrap} ${styles.connectGrid}`}>
          <div>
            <p className={styles.eyebrow}>CONNECT WITH FIVEMCOACH</p>
            <h2 id="connect-heading">Choose the most useful next conversation.</h2>
            <p>Ask the community, watch the team work, or send project context directly.</p>
          </div>
          <div className={styles.connectLinks}>
            <a href="/go/discord" target="_blank" rel="noopener noreferrer">
              <IconBrandDiscord aria-hidden="true" /><span><strong>Discord</strong><small>Community and questions</small></span><IconArrowRight aria-hidden="true" />
            </a>
            <a href="/go/youtube" target="_blank" rel="noopener noreferrer">
              <IconBrandYoutube aria-hidden="true" /><span><strong>YouTube</strong><small>Builds and practical walkthroughs</small></span><IconArrowRight aria-hidden="true" />
            </a>
            <Link href={localizedPath(locale, "/contact")}>
              <IconMail aria-hidden="true" /><span><strong>Contact</strong><small>Share your project and objective</small></span><IconArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
