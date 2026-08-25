import { IconArrowRight } from "@tabler/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PartnerInquiryForm } from "@/components/company/InquiryForms";
import PartnersDirectory from "@/components/investors-1";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, pageRobots, SITE_URL } from "@/lib/seo-meta";
import { ZEROTRUST_ANNOUNCEMENT_URL, ZEROTRUST_LINK_REL, ZEROTRUST_PRODUCT_URL } from "@/lib/zerotrust";
import styles from "../company-pages.module.css";

type Props = { params: Promise<{ locale: string }> };
const TITLE = "FiveMCoach Partners";
const DESCRIPTION = "See FiveMCoach's verified collaborations and how the team distinguishes partnerships from ordinary ecosystem references.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return { title: TITLE, description: DESCRIPTION, alternates: pageAlternates(locale, "/partners"), robots: pageRobots(locale, "/partners"), openGraph: { title: TITLE, description: DESCRIPTION, url: localeUrl(locale, "/partners"), images: defaultOgImages(TITLE) } };
}

export default async function PartnersPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "Partners", path: "/partners" }]);
  const pageLd = { "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}/partners#webpage`, url: `${SITE_URL}/partners`, name: TITLE, description: DESCRIPTION, about: { "@id": `${SITE_URL}/#organization` } };

  return <main id="main-content" className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageLd) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
    <section className={styles.hero}><div className={styles.wrap}><nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={localizedPath(locale, "/")}>Home</Link><span aria-hidden="true">/</span><span aria-current="page">Partners</span></nav><div className={styles.heroGrid}><div><p className={styles.eyebrow}>FIVEMCOACH PARTNERS</p><h1>Verified collaborations, clearly labeled.</h1></div><p className={styles.heroLead}>We name a company as a partner only when a public, verifiable collaboration exists. Ecosystem references elsewhere on the site do not imply endorsement or integration.</p></div></div></section>
    <PartnersDirectory />
    <section className={`${styles.section} ${styles.soft}`} aria-labelledby="verified-heading"><div className={styles.wrap}><article className={styles.partnerCard}><span className={styles.partnerLogo}><Image src="/logos/brands/zerotrust.webp" alt="ZeroTrust" width={160} height={160} /></span><div><span className={styles.status}>VERIFIED COLLABORATION</span><h2 id="verified-heading">ZeroTrust</h2><p>FiveMCoach and ZeroTrust publicly announced their collaboration around practical FiveM security education and product context. Commercial links are labeled accordingly.</p><div className={styles.actions}><a className={styles.primary} href={ZEROTRUST_ANNOUNCEMENT_URL} target="_blank" rel={ZEROTRUST_LINK_REL}>Read the announcement <IconArrowRight aria-hidden="true" /></a><a className={styles.secondary} href={ZEROTRUST_PRODUCT_URL} target="_blank" rel={ZEROTRUST_LINK_REL}>Visit ZeroTrust</a></div></div></article></div></section>
    <section className={styles.section} aria-labelledby="partner-form-heading"><div className={styles.narrowWrap}><div className={styles.sectionHeading}><p className={styles.eyebrow}>PROPOSE A COLLABORATION</p><h2 id="partner-form-heading">Show the member benefit first.</h2><p>Share a concise proposal, public context, and the practical value for FiveM builders. Submission does not imply approval or endorsement.</p></div><div className={styles.formShell}><PartnerInquiryForm /></div></div></section>
  </main>;
}
