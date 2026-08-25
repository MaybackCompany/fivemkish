import { IconArrowRight, IconMail, IconNews } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { NewsletterForm } from "../blog/NewsletterForm";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, pageRobots, SITE_URL } from "@/lib/seo-meta";
import styles from "../company-pages.module.css";

type Props = { params: Promise<{ locale: string }> };
const TITLE = "FiveMCoach Community and Socials";
const DESCRIPTION = "Find the FiveMCoach community, journal, contact route, and linked public video and Instagram channels in one place.";
type SocialBrand = "discord" | "instagram" | "youtube";

const brandFill: Record<SocialBrand, string> = {
  discord: "#5865f2",
  instagram: "linear-gradient(135deg, #833ab4 0%, #fd1d1d 52%, #fcb045 100%)",
  youtube: "#ff0000",
};

function SocialLogo({ brand, inverse = false }: { brand: SocialBrand; inverse?: boolean }) {
  return <span
    aria-hidden="true"
    className={styles.socialLogo}
    style={{
      "--social-logo": `url('/logos/socials/${brand}.svg')`,
      "--social-fill": inverse ? "#fff" : brandFill[brand],
    } as CSSProperties}
  />;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return { title: TITLE, description: DESCRIPTION, alternates: pageAlternates(locale, "/socials"), robots: pageRobots(locale, "/socials"), openGraph: { title: TITLE, description: DESCRIPTION, url: localeUrl(locale, "/socials"), images: defaultOgImages(TITLE) } };
}

export default async function SocialsPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "Community and socials", path: "/socials" }]);
  const pageLd = { "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}/socials#webpage`, url: `${SITE_URL}/socials`, name: TITLE, description: DESCRIPTION, about: { "@id": `${SITE_URL}/#organization` } };
  const channels = [
    { href: "/go/discord", label: "Discord Community", detail: "Ask questions, meet FiveM builders, and get context from the community.", icon: <SocialLogo brand="discord" /> },
    { href: "/go/youtube", label: "YouTube", detail: "FiveM ecosystem videos from the linked publisher.", icon: <SocialLogo brand="youtube" /> },
    { href: "/go/instagram", label: "Instagram", detail: "Updates and releases from the linked publisher.", icon: <SocialLogo brand="instagram" /> },
    { href: "/blog", label: "FiveMCoach Journal", detail: "Practical FiveM guides, reviews, and decision support.", icon: <IconNews aria-hidden="true" /> },
    { href: "/contact", label: "Contact", detail: "Project, service, partnership, and general inquiries.", icon: <IconMail aria-hidden="true" /> },
  ] as const;

  return <main id="main-content" className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageLd) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
    <section className={styles.hero}><div className={styles.wrap}><nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={localizedPath(locale, "/")}>Home</Link><span aria-hidden="true">/</span><span aria-current="page">Community and socials</span></nav><div className={styles.heroGrid}><div><p className={styles.eyebrow}>FIVEMCOACH LINKS AND PUBLIC CHANNELS</p><h1>Choose the place that fits the conversation.</h1></div><p className={styles.heroLead}>Use Discord for community context, the Journal for durable guidance, linked video and Instagram channels for public updates, and Contact for a private project conversation.</p></div></div></section>
    <section className={styles.section} aria-labelledby="channels-heading"><div className={styles.wrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>COMMUNITY, CONTENT &amp; CONTACT</p><h2 id="channels-heading">Choose the route that fits the conversation.</h2></div><div className={styles.grid3}>{channels.map(({ href, label, detail, icon }) => <Link key={href} className={styles.channel} href={href.startsWith("/go/") ? href : localizedPath(locale, href)} prefetch={href.startsWith("/go/") ? false : undefined}><span className={styles.icon}>{icon}</span><span><strong>{label}</strong><small>{detail}</small></span><IconArrowRight aria-hidden="true" /></Link>)}</div><p className={styles.note}>External channel links are provided for context. Each linked publisher remains responsible for its ownership, content, and claims.</p></div></section>
    <section className={`${styles.section} ${styles.soft}`} aria-labelledby="builder-brief"><div className={styles.narrowWrap}><div className={styles.newsletterPanel}><p className={styles.eyebrow}>THE FIVEM BUILDER BRIEF</p><h2 id="builder-brief">One useful FiveM decision in your inbox.</h2><p>One practical problem, one clearer decision, and one actionable next step. Important ecosystem changes when they matter. No fixed schedule or filler.</p><div className={styles.newsletterForm}><NewsletterForm /></div></div></div></section>
    <section className={styles.cta}><div className={`${styles.wrap} ${styles.ctaInner}`}><div><p className={styles.eyebrow}>JOIN THE COMMUNITY</p><h2>Start where FiveM context is shared.</h2></div><a className={styles.primary} href="/go/discord" target="_blank" rel="noopener noreferrer">Open Discord <SocialLogo brand="discord" inverse /></a></div></section>
  </main>;
}
