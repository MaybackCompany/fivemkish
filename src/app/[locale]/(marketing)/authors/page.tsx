import { IconArrowRight, IconBooks, IconCalendarStats, IconShieldCheck } from "@tabler/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AuthorsEditorialJourney from "@/components/team-13";
import { POSTS } from "@/content/blog/posts";
import { FOUNDER_PROFILE } from "@/lib/brand";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, pageRobots, SITE_URL } from "@/lib/seo-meta";
import styles from "../company-pages.module.css";

type Props = { params: Promise<{ locale: string }> };
const TITLE = "FiveMCoach Authors";
const DESCRIPTION = "Meet the people responsible for FiveMCoach guides, reviews, and practical FiveM education.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return { title: TITLE, description: DESCRIPTION, alternates: pageAlternates(locale, "/authors"), robots: pageRobots(locale, "/authors"), openGraph: { title: TITLE, description: DESCRIPTION, url: localeUrl(locale, "/authors"), images: defaultOgImages(TITLE) } };
}

export default async function AuthorsPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const authoredPosts = POSTS.filter(
    (post) => post.author.name === FOUNDER_PROFILE.name,
  ).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const articleCount = authoredPosts.length;
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "Authors", path: "/authors" }]);
  const pageLd = { "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}/authors#webpage`, url: `${SITE_URL}/authors`, name: TITLE, description: DESCRIPTION, about: { "@id": `${SITE_URL}/#organization` } };

  return <main id="main-content" className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageLd) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
    <section className={styles.hero}><div className={styles.wrap}><nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={localizedPath(locale, "/")}>Home</Link><span aria-hidden="true">/</span><span aria-current="page">Authors</span></nav><div className={styles.heroGrid}><div><p className={styles.eyebrow}>FIVEMCOACH AUTHORS</p><h1>Accountable guidance, not anonymous content.</h1></div><p className={styles.heroLead}>Every retained guide has a named author, a visible update date, and a defined editorial responsibility. Start with the person behind the work.</p></div></div></section>
    <section className={styles.section}><div className={styles.wrap}><article className={styles.profile}><Image src="/landing-v2-assets/operators/kishi.webp" alt="Kishi" width={500} height={500} className={styles.profileImage} /><div><p className={styles.eyebrow}>VERIFIED AUTHOR</p><h2>Kishi</h2><p>{FOUNDER_PROFILE.bio}</p><ul className={styles.tagList}>{FOUNDER_PROFILE.knowsAbout.map((subject) => <li key={subject}>{subject}</li>)}</ul><Link className={styles.cardLink} href={localizedPath(locale, "/authors/kishi")}>Profile and {articleCount} attributed guides <IconArrowRight aria-hidden="true" /></Link></div></article></div></section>
    <AuthorsEditorialJourney />
    <section className={`${styles.section} ${styles.soft}`} aria-labelledby="standards-heading"><div className={styles.wrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>EDITORIAL STANDARD</p><h2 id="standards-heading">What readers can verify.</h2></div><div className={styles.grid3}><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconBooks aria-hidden="true" /></span><h3>Named ownership</h3><p>A real byline connects each guide to the person responsible for its advice.</p></article><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconCalendarStats aria-hidden="true" /></span><h3>Visible dates</h3><p>Published and updated dates help readers judge whether operational guidance is current.</p></article><article className={`${styles.card} ${styles.cardCompact}`}><span className={styles.icon}><IconShieldCheck aria-hidden="true" /></span><h3>Clear boundaries</h3><p>Guides separate practical experience from official policy, partnerships, and guarantees.</p></article></div></div></section>
    <section className={styles.section} aria-labelledby="author-guides"><div className={styles.wrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>RECENTLY PUBLISHED</p><h2 id="author-guides">Guides with a named owner.</h2><p>Only work explicitly attributed to Kishi appears here. Unverified database or external bylines are never assigned automatically.</p></div><div className={styles.articleGrid}>{authoredPosts.slice(0, 3).map((post) => <article className={styles.articleCard} key={post.slug}><Link href={localizedPath(locale, `/blog/${post.slug}`)}><Image src={post.heroImage || "/brand/fivemcoach/art-clouds.png"} alt="" width={720} height={405} /><div><span>{post.category} · {post.readingTime} min</span><h3>{post.title}</h3><p>{post.description}</p></div></Link></article>)}</div></div></section>
    <section className={styles.cta}><div className={`${styles.wrap} ${styles.ctaInner}`}><div><p className={styles.eyebrow}>READ THE JOURNAL</p><h2>Start with the problem you are solving.</h2></div><Link className={styles.primary} href={localizedPath(locale, "/blog")}>Browse FiveM guides <IconArrowRight aria-hidden="true" /></Link></div></section>
  </main>;
}
