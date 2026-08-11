import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  Crown,
  Eye,
  Handshake,
  KeyRound,
  Layers,
  MessageSquareWarning,
  Play,
  ShieldCheck,
  Store,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { AboutStats } from "@/components/about/AboutStats";
import { OPERATORS } from "@/data/operators";
import { QUASAR_VIDEOS, showcaseThumb } from "@/data/quasar-showcases";
import { LOCALE_META } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, SITE_URL } from "@/lib/seo-meta";

// /about — E-E-A-T authority page: who runs FiveM Coach, the Quasar Store
// relationship, why the service exists, what makes it credible, and who is
// behind it. Premium company/trust page in the landing-v2 visual language,
// re-expressed with the global marketing tokens (bg-card / border / accent).

export const dynamic = "force-static";
export const revalidate = 3600;

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "About FiveM Coach";
const DESCRIPTION =
  "FiveM Coach is the consulting, audit, education, and build arm of Quasar Store, helping server owners, developers, and Tebex sellers make better decisions.";

// Single self-contained authority passage. Rendered on-page and mirrored into
// the AboutPage JSON-LD description so on-page copy and schema match exactly.
// This is the one paragraph we want AI engines to lift as a whole.
const AUTHORITY_STATEMENT =
  "FiveM Coach is the coaching, audit, and done-for-you build arm of Quasar Store, the number one FiveM script marketplace. The same team behind Quasar has sold more than 60,000 FiveM scripts, helped launch over 2,000 servers, won the Tebex Legends Award six times, and built a community of more than 30,000 server owners and developers. FiveM Coach exists to put that experience to work directly on your project. We coach server owners and developers through the decisions that decide whether a server launches and grows, we run Server X-Ray Audits that tell you exactly what to fix, keep, remove, and buy next, and we take on done-for-you builds when a stack needs hands-on work. The goal is simple: fewer wasted purchases, fewer stalled launches, and a clear next step backed by people who have shipped at scale.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | The Team Behind Quasar Store`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/about"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/about"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

// External proof surfaces. Every URL is real and publicly verifiable — never
// add a card here whose destination cannot corroborate the claim.
// TODO(owner): when an official Tebex Legends award page/asset exists, link the
// award card to it directly instead of the internal /company-information sources page.
const PROOF_LINKS: {
  key: string;
  href: string;
  external: boolean;
  icon: LucideIcon;
}[] = [
  { key: "proofStore", href: "https://www.quasar-store.com", external: true, icon: Store },
  { key: "proofTrustpilot", href: "https://www.trustpilot.com/review/buy.quasar-store.com", external: true, icon: ShieldCheck },
  { key: "proofYoutube", href: "https://www.youtube.com/@quasarstore", external: true, icon: Play },
  { key: "proofLegends", href: "/company-information", external: false, icon: Award },
  { key: "proofFacts", href: "/company-information", external: false, icon: Eye },
];

const WHY_KEYS = ["whyItem1", "whyItem2", "whyItem3", "whyItem4", "whyItem5", "whyItem6"];

const DIFFERENTIATORS: { key: string; icon: LucideIcon; wide?: boolean }[] = [
  { key: "diff1", icon: Crown, wide: true },
  { key: "diff2", icon: Layers },
  { key: "diff3", icon: MessageSquareWarning },
  { key: "diff4", icon: Wrench },
  { key: "diff5", icon: KeyRound },
  { key: "diff6", icon: Handshake, wide: true },
];

// Capability map: lifecycle stages, not a price list. Items reference the
// 9 expertise areas; packages/pricing live on /services and /pricing.
const CAPABILITY_STAGES: { titleKey: string; itemKeys: string[] }[] = [
  { titleKey: "capStage1Title", itemKeys: ["capItem1", "capItem2", "capItem3"] },
  { titleKey: "capStage2Title", itemKeys: ["capItem4", "capItem5", "capItem6"] },
  { titleKey: "capStage3Title", itemKeys: ["capItem7", "capItem8"] },
  { titleKey: "capStage4Title", itemKeys: ["capItem9", "capItem10"] },
];

const WAYS: { key: string; href: string }[] = [
  { key: "way1", href: "/school" },
  { key: "way2", href: "/pricing" },
  { key: "way3", href: "/services" },
];

const FOR_KEYS = ["forItem1", "forItem2", "forItem3", "forItem4", "forItem5", "forItem6"];
const NOT_FOR_KEYS = ["notForItem1", "notForItem2", "notForItem3", "notForItem4"];

// TODO(owner): documented client case studies (initial situation, work done,
// outcome) are not yet available as verified content. Until they are, the
// "Work on record" section shows real, public Quasar product showcases only.
// Do not add case-study cards with invented clients, numbers, or outcomes.
const SHOWCASES = QUASAR_VIDEOS.slice(0, 6);

export default async function AboutPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = await getTranslations("aboutPage");

  const aboutPage = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: TITLE,
    description: AUTHORITY_STATEMENT,
    url: localeUrl(locale, "/about"),
    about: { "@id": `${SITE_URL}/#organization` },
  };

  // Reference the canonical Person node (#kishi, defined in full on
  // /authors/kishi) instead of forking a thin duplicate. Sharing the @id lets
  // Google consolidate authorship signals onto one author entity; worksFor
  // points at the #organization node emitted by SiteSchema in the layout.
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#kishi`,
    name: "Kishi",
    url: localeUrl(locale, "/authors/kishi"),
    jobTitle: "Founder & Lead Mentor",
    worksFor: { "@id": `${SITE_URL}/#organization` },
    image: { "@type": "ImageObject", url: `${SITE_URL}/landing-v2-assets/operators/kishi.webp` },
    description:
      "Founder and lead mentor at FiveM Coach. Built the system behind 60,000+ FiveM scripts sold and 6 Tebex Legends Awards.",
  };

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "About", path: "/about" },
  ]);

  const kishi = OPERATORS[0];
  const otherOperators = OPERATORS.slice(1);

  return (
    <div className="min-h-screen">
      {[aboutPage, person, breadcrumb].map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main id="main-content" className="mx-auto max-w-5xl px-4 md:px-8">
        {/* ============ 1. Hero: asymmetric, brand relationship on the right ============ */}
        <section className="grid grid-cols-1 items-center gap-10 py-16 md:grid-cols-[1fr_minmax(300px,380px)] md:py-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-accent">{t("eyebrow")}</p>
            <h1 className="mt-3 max-w-xl font-display text-4xl font-semibold leading-[1.08] text-foreground md:text-5xl">
              {t("heroTitle")}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              {t("heroSubtitle")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={localizedPath(locale, "/pricing")}
                className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-accent-hover"
              >
                {t("heroCtaPrimary")}
              </Link>
              <Link
                href={localizedPath(locale, "/audit")}
                className="rounded-xl border border-border px-6 py-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-secondary"
              >
                {t("heroCtaSecondary")}
              </Link>
            </div>
          </div>

          {/* One team, two surfaces: the Quasar Store -> FiveM Coach relationship */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-2xl"
            />
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
              {t("heroPanelEyebrow")}
            </p>
            <div className="mt-4 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
                <Store className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-foreground">{t("heroPanelStore")}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t("heroPanelStoreDesc")}</p>
              </div>
            </div>
            <div aria-hidden className="ml-5 h-7 w-px bg-gradient-to-b from-accent/60 to-accent/15" />
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/40 bg-accent/15 text-accent">
                <Crown className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-foreground">{t("heroPanelCoach")}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t("heroPanelCoachDesc")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 2. Credibility statistics (shown once) ============ */}
        <AboutStats locale={locale} />

        {/* ============ Authority statement: the AI-liftable passage ============ */}
        <section className="pb-14">
          <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
            <div className="border-l-2 border-accent pl-5">
              <p className="text-base leading-relaxed text-foreground md:text-[17px]">{AUTHORITY_STATEMENT}</p>
            </div>
            <p className="mt-4 pl-5 text-sm">
              <Link
                href={localizedPath(locale, "/company-information")}
                className="font-medium text-accent transition-colors hover:underline"
              >
                {t("brandEntityLink")} →
              </Link>
            </p>
          </div>
        </section>

        {/* ============ 3. Verified credibility: public, checkable proof ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("proofTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("proofSub")}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROOF_LINKS.map(({ key, href, external, icon: Ico }) => {
              const inner = (
                <>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
                    <Ico className="h-4 w-4" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-display text-sm font-semibold text-foreground">
                      {t(`${key}Title`)}
                      {external ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2} aria-hidden />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2} aria-hidden />
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{t(`${key}Desc`)}</span>
                  </span>
                </>
              );
              const cardClass =
                "flex items-start gap-3 rounded-2xl border border-border bg-card p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40";
              return external ? (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cardClass}
                  aria-label={`${t(`${key}Title`)} (${t("externalLinkAria")})`}
                >
                  {inner}
                </a>
              ) : (
                <Link key={key} href={localizedPath(locale, href)} className={cardClass}>
                  {inner}
                </Link>
              );
            })}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t("proofRelationship")}</p>
        </section>

        {/* ============ 4. Why FiveM Coach exists: the pattern -> the fix ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("whyTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("whySub")}</p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <ul className="space-y-2.5">
              {WHY_KEYS.map((key) => (
                <li
                  key={key}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-muted-foreground"
                >
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" strokeWidth={2.5} aria-hidden />
                  {t(key)}
                </li>
              ))}
            </ul>
            <div className="flex flex-col justify-center rounded-2xl border border-accent/30 bg-accent/[0.06] p-6 md:p-7">
              <p className="font-display text-lg font-semibold leading-snug text-foreground md:text-xl">
                {t("whyKeyMessage")}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t("whyKeyClose")}</p>
            </div>
          </div>
        </section>

        {/* ============ 5. What makes it different: bento ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("diffTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("diffSub")}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DIFFERENTIATORS.map(({ key, icon: Ico, wide }) => (
              <div
                key={key}
                className={`group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40 ${wide ? "lg:col-span-2" : ""}`}
              >
                <span
                  aria-hidden
                  className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                />
                <span className="grid h-9 w-9 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
                  <Ico className="h-4 w-4" strokeWidth={2} aria-hidden />
                </span>
                <h3 className="mt-3 font-display text-sm font-semibold text-foreground">{t(`${key}Title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`${key}Body`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ============ 6. Work on record: real shipped products ============ */}
        <section className="pb-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">{t("workTitle")}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("workSub")}</p>
            </div>
            <a
              href="https://www.youtube.com/@quasarstore"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-accent underline-offset-2 hover:underline"
              aria-label={`${t("workAllLink")} (${t("externalLinkAria")})`}
            >
              {t("workAllLink")} ↗
            </a>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {SHOWCASES.map((v) => (
              <a
                key={v.id}
                href={`https://www.youtube.com/watch?v=${v.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative overflow-hidden rounded-xl border border-border bg-card transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40"
                aria-label={`${v.title} (${t("externalLinkAria")})`}
              >
                <span className="relative block aspect-video overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={showcaseThumb(v.id)}
                    alt={`${v.title}, Quasar Store product showcase`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent text-accent-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" strokeWidth={0} />
                  </span>
                </span>
                <span className="block px-3 py-2.5 text-xs font-semibold text-foreground">{v.title}</span>
              </a>
            ))}
          </div>
        </section>

        {/* ============ 7. Capability map: lifecycle, not a price list ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("capTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("capSub")}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITY_STAGES.map((stage, i) => (
              <div key={stage.titleKey} className="rounded-2xl border border-border bg-card p-5">
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-accent">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-foreground">{t(stage.titleKey)}</h3>
                <ul className="mt-3 space-y-2">
                  {stage.itemKeys.map((k) => (
                    <li key={k} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2.5} aria-hidden />
                      {t(k)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">
            <Link
              href={localizedPath(locale, "/services")}
              className="font-medium text-accent transition-colors hover:underline"
            >
              {t("capServicesLink")} →
            </Link>
          </p>
        </section>

        {/* ============ 8. Ways to work: three engagement models ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("waysTitle")}</h2>
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {WAYS.map(({ key, href }) => (
              <Link
                key={key}
                href={localizedPath(locale, href)}
                className="group rounded-2xl border border-border bg-card p-6 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40"
              >
                <p className="inline-flex rounded-full border border-accent/25 bg-accent/10 px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-accent">
                  {t(`${key}Tag`)}
                </p>
                <h3 className="mt-3 font-display text-base font-semibold text-foreground">{t(`${key}Title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`${key}Body`)}</p>
              </Link>
            ))}
          </div>
          <div className="mt-5">
            <Link
              href={localizedPath(locale, "/pricing")}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-secondary"
            >
              {t("waysCta")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>

        {/* ============ 9. Team: real people, on record ============ */}
        <section className="pb-14">
          <h2 className="font-display text-2xl font-semibold text-foreground">{t("teamTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("teamSub")}</p>

          {/* Founder, featured */}
          <div className="mt-6 rounded-2xl border border-border bg-card p-6 md:p-7">
            <div className="flex items-start gap-4">
              <Image
                src={kishi.img}
                alt="Kishi, Founder and Lead Mentor at FiveM Coach"
                width={64}
                height={64}
                className="h-16 w-16 shrink-0 rounded-full border border-accent/30 object-cover"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-foreground">
                  <Link href={localizedPath(locale, "/authors/kishi")} className="transition-colors hover:text-accent">
                    {t("teamName")}
                  </Link>
                </p>
                <p className="text-xs text-muted-foreground">{t("teamRole")}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("teamBody1")}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("teamBody2")}</p>
                <p className="mt-3 text-sm">
                  <Link
                    href={localizedPath(locale, "/authors/kishi")}
                    className="font-medium text-accent transition-colors hover:underline"
                  >
                    {t("teamProfileLink")} →
                  </Link>
                </p>
              </div>
            </div>
          </div>

          {/* The other operators */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {otherOperators.map((o) => (
              <div key={o.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-3">
                  <Image
                    src={o.img}
                    alt={`${o.name}, ${o.title}`}
                    width={44}
                    height={44}
                    className="h-11 w-11 shrink-0 rounded-full border border-accent/25 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-foreground">{o.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{o.title}</p>
                  </div>
                </div>
                <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{o.creds}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-2xl border border-border bg-secondary/50 p-5">
            <h3 className="font-display text-sm font-semibold text-foreground">{t("teamWiderTitle")}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("teamWiderBody")}</p>
          </div>
        </section>

        {/* ============ 10. Who it is for / not for ============ */}
        <section className="pb-14">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-base font-semibold text-foreground">{t("forTitle")}</h2>
              <ul className="mt-4 space-y-3">
                {FOR_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-base font-semibold text-foreground">{t("notForTitle")}</h2>
              <ul className="mt-4 space-y-3">
                {NOT_FOR_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" strokeWidth={2.5} aria-hidden />
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ============ 11. Honest limitations, stated as a position ============ */}
        <section className="pb-14">
          <div className="rounded-2xl border border-border bg-card p-6 md:p-7">
            <div className="border-l-2 border-accent pl-5">
              <h2 className="font-display text-base font-semibold text-foreground">{t("honestTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("honestBody")}</p>
            </div>
          </div>
        </section>

        {/* ============ 12. Final CTA ============ */}
        <section className="pb-20">
          <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-accent/[0.06] p-8 md:p-10">
            <span
              aria-hidden
              className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-accent/10 blur-2xl"
            />
            <h2 className="max-w-xl font-display text-2xl font-semibold text-foreground md:text-3xl">
              {t("ctaFinalTitle")}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{t("ctaFinalBody")}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={localizedPath(locale, "/pricing")}
                className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-accent-hover"
              >
                {t("ctaFinalPrimary")}
              </Link>
              <Link
                href={localizedPath(locale, "/contact")}
                className="rounded-xl border border-border px-6 py-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-secondary"
              >
                {t("ctaFinalSecondary")}
              </Link>
              <Link
                href={localizedPath(locale, "/audit")}
                className="text-sm font-medium text-accent underline-offset-2 hover:underline"
              >
                {t("ctaFinalTertiary")}
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

