import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShieldCheck, Server, Users, DollarSign, Clock, XCircle, TrendingUp } from "lucide-react";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localizedPageMetadata, normalizeLocale, SITE_URL } from "@/lib/seo-meta";
import { inLanguageFor } from "@/components/seo/SiteSchema";

// Render mode: registered in LOCALIZED_PATHS (es, fr), so it must stay dynamic.
// Under force-static the root layout's getLocale() resolves before
// [locale]/layout's setRequestLocale, and BOTH <html lang> and every
// getTranslations() call revert to English. This page previously had no
// render-mode export at all — correct by luck, unprotected against a future
// perf pass adding force-static.
export const dynamic = "force-dynamic";
import { pageMeta } from "@/lib/page-meta-i18n";
import { buildWebPage } from "@/lib/jsonld";
import { resolvePrice } from "@/lib/resolve-price";
import { PageFaq, type FaqItem } from "@/components/seo/PageFaq";
import { localizedPath } from "@/lib/member-navigation";
import { localePathPrefix } from "@/i18n/config";

// Answer-first summary + FAQ are English on purpose: the whole site currently
// serves English (translations deferred, non-en noindexed), and these strings
// double as the FAQPage JSON-LD source. Keep them free of income/earnings
// claims (zero-income lock) and free of em dashes / emoji (copy rules).
const SUMMARY =
  "FiveM Coach by Quasar helps FiveM server owners diagnose their stack, choose the right framework and scripts for the concept, set up a compliant Tebex store, and decide whether to fix the work themselves, with guidance, or through an agreed build scope. Start with the free Server Checkup.";

const FAQ: readonly FaqItem[] = [
  {
    question: "How long does it take to launch a FiveM server?",
    answer:
      "Timing depends on the agreed scope and on how much you build yourself. The written scope names the delivery commitment before work starts.",
  },
  {
    question: "Do I need to know how to code to run a FiveM server?",
    answer:
      "No. On the done-with-you path we guide your decisions and review your work; on the done-for-you path our team builds the server for you and hands it over ready to run.",
  },
  {
    question: "Which framework should I use, ESX, QBCore, or QBox?",
    answer:
      "We help you choose based on your server's concept, the scripts you want to run, and your team's experience, then set the framework up correctly the first time so you are not rebuilding later.",
  },
  {
    question: "Is the Tebex store setup compliant?",
    answer:
      "Yes. We set your Tebex store up to follow FiveM and Tebex rules so it stays in good standing.",
  },
  {
    question: "What is the Ship It Guarantee?",
    answer:
      "On Elite we back your build with your roadmap, reviews, and direct answers at set response times. On Enterprise our team builds until the agreed server is delivered. All sales are final; there is no cash-refund remedy.",
  },
  {
    question: "I already have a server. Can you help?",
    answer:
      "Yes. We audit what you have, fix what is broken, and give you a clear next-step build plan. The quiz gives you a free build plan to start.",
  },
];

// Prices derive from the ONE price-derivation seam (resolvePrice) so /for never
// drifts from the main pricing page, the card, or the schema (ADR 0002, 01c). EUR
// is the canonical currency crawlers + AI see, so it matches the EUR Product/Offer
// JSON-LD; cards present the yearly plan as a /mo equivalent.
const BUILDER_YEARLY = resolvePrice({ tier: "pro", currency: "EUR", interval: "yearly", seats: 1 });
const ELITE_YEARLY = resolvePrice({ tier: "elite", currency: "EUR", interval: "yearly", seats: 1 });
const BUILDER_MO = Math.round((BUILDER_YEARLY.planMinor ?? 0) / 12 / 100);
const ELITE_MO = Math.round((ELITE_YEARLY.planMinor ?? 0) / 12 / 100);
const BUILDER_YR = BUILDER_YEARLY.planFormatted ?? "";
const ELITE_YR = ELITE_YEARLY.planFormatted ?? "";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const meta = pageMeta("/for/server-owners", locale);
  return {
    title: meta.title,
    description: meta.description,
    ...localizedPageMetadata(locale, "/for/server-owners"),
    openGraph: {
      title: meta.title,
      description: meta.ogDescription,
      images: defaultOgImages(meta.title),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function ServerOwnersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const t = await getTranslations("forServerOwners");

  // WebPage + speakable: this is an answer-bearing page, so point voice/answer
  // engines at the "In short" summary (.fso-answer) and the H1. BreadcrumbList
  // gives it the Home > For server owners trail every indexable pillar carries.
  const webPage = buildWebPage({
    id: `${SITE_URL}${localePathPrefix(locale)}/for/server-owners#webpage`,
    url: `${SITE_URL}${localePathPrefix(locale)}/for/server-owners`,
    name: "For FiveM Server Owners",
    isPartOfId: `${SITE_URL}/#website`,
    aboutId: `${SITE_URL}/#organization`,
    // Was hardcoded "en" on a page registered and indexable in es + fr, so
    // /fr/for/server-owners contradicted itself: #website said fr-FR while this
    // #webpage, which isPartOf that very node, said English.
    inLanguage: inLanguageFor(locale),
    speakableSelectors: [".fso-answer", "h1"],
  });
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "For server owners", path: "/for/server-owners" },
  ]);

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPage) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />
      <main id="main-content">
      {/* ── Hero ─────────────────────────────────────── */}
      <section className="bg-background py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            {t("eyebrow")}
          </p>
          <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold leading-[1.15] tracking-tight text-foreground">
            {t("heroTitle")}
          </h1>
          <p className="mt-6 text-sm text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            {t("heroSubtitle")}
          </p>
          <div className="mt-8">
            <Link
              href={localizedPath(locale, "/quiz?path=server_owner")}
              className="inline-block rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] active:transition-transform"
            >
              {t("heroCta")}
            </Link>
          </div>
        </div>
      </section>

      {/* ── Answer-first summary (GEO citability) ────── */}
      <section className="bg-background px-4 md:px-8 pb-4">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-xl border border-accent/20 bg-accent/5 p-5">
            <p className="fso-answer text-sm text-foreground leading-relaxed">
              <span className="font-semibold">In short: </span>
              {SUMMARY}
            </p>
          </div>
        </div>
      </section>

      {/* ── Pain Points ──────────────────────────────── */}
      <section className="bg-secondary py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
            {t("painEyebrow")}
          </p>
          <div className="space-y-4">
            {[
              { icon: XCircle, key: "pain1" },
              { icon: Users, key: "pain2" },
              { icon: DollarSign, key: "pain3" },
              { icon: Server, key: "pain4" },
            ].map((pain) => (
              <div
                key={pain.key}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-5"
              >
                <div className="mt-0.5 shrink-0">
                  <pain.icon className="h-4 w-4 text-destructive" />
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t(pain.key)}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted-foreground leading-relaxed">
            {t("painClosing")}
          </p>
        </div>
      </section>

      {/* ── Outcomes ─────────────────────────────────── */}
      <section className="bg-background py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
            {t("outcomesEyebrow")}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { metricKey: "outcome1Metric", labelKey: "outcome1Label", descKey: "outcome1Desc", icon: Clock },
              { metricKey: "outcome2Metric", labelKey: "outcome2Label", descKey: "outcome2Desc", icon: DollarSign },
              { metricKey: "outcome3Metric", labelKey: "outcome3Label", descKey: "outcome3Desc", icon: TrendingUp },
            ].map((outcome) => (
              <div
                key={outcome.metricKey}
                className="rounded-xl border border-border bg-card p-5"
              >
                <outcome.icon className="h-5 w-5 text-success mb-3" />
                <p className="font-display text-xl font-semibold text-foreground">
                  {t(outcome.metricKey)}
                </p>
                <p className="text-sm font-medium text-foreground mt-0.5">
                  {t(outcome.labelKey)}
                </p>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  {t(outcome.descKey)}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted-foreground leading-relaxed">
            {t("outcomesClosing")}
          </p>
        </div>
      </section>

      {/* ── Testimonial ──────────────────────────────── */}
      <section className="bg-secondary py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-sm font-semibold text-accent">
                GR
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{t("testimonialName")}</p>
                <p className="text-xs text-muted-foreground">{t("testimonialRole")}</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              &ldquo;{t("testimonialQuote")}&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* ── Ship It Guarantee ──────────────────────── */}
      <section className="bg-background py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-xl border border-success/30 bg-success/5 p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-6 w-6 text-success shrink-0 mt-0.5" />
              <div>
                <p className="font-display text-lg font-semibold text-foreground">
                  {t("guaranteeTitle")}
                </p>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {t("guaranteeBody")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing Summary ──────────────────────────── */}
      <section className="bg-secondary py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
            {t("pricingEyebrow")}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Builder */}
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="font-display text-lg font-semibold text-foreground">
                {t("builderTitle")}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("builderDesc")}
              </p>
              <p className="mt-4 font-display text-2xl font-semibold text-foreground">
                {`$${BUILDER_MO}`}<span className="text-sm font-normal text-muted-foreground">{t("perMonth")}</span>
              </p>
              <p className="text-xs text-muted-foreground">Billed annually at {BUILDER_YR}</p>
              <Link
                href={localizedPath(locale, "/checkout?tier=pro&billing=yearly")}
                className="mt-4 inline-block w-full rounded-lg border-2 border-primary py-2.5 text-center text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] active:transition-transform"
              >
                {t("builderCta")}
              </Link>
            </div>

            {/* Elite */}
            <div className="rounded-xl border border-border bg-card p-5 ring-2 ring-accent/30">
              <div className="flex items-center gap-2">
                <p className="font-display text-lg font-semibold text-foreground">
                  {t("eliteTitle")}
                </p>
                <span className="rounded-full bg-accent/15 px-3 py-0.5 text-[10px] font-semibold text-accent">
                  {t("eliteBadge")}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("eliteDesc")}
              </p>
              <p className="mt-4 font-display text-2xl font-semibold text-foreground">
                {`$${ELITE_MO}`}<span className="text-sm font-normal text-muted-foreground">{t("perMonth")}</span>
              </p>
              <p className="text-xs text-muted-foreground">Billed annually at {ELITE_YR}</p>
              <Link
                href={localizedPath(locale, "/checkout?tier=elite&billing=yearly")}
                className="mt-4 inline-block w-full rounded-lg bg-accent px-6 py-2.5 text-center text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] active:transition-transform"
              >
                {t("eliteCta")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ + FAQPage JSON-LD (GEO citability) ───── */}
      <PageFaq items={FAQ} />

      {/* ── Final CTA ────────────────────────────────── */}
      <section className="bg-background py-16 md:py-24 px-4 md:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            {t("finalTitle")}
          </h2>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed max-w-xl mx-auto">
            {t("finalSubtitle")}
          </p>
          <div className="mt-8">
            <Link
              href={localizedPath(locale, "/quiz?path=server_owner")}
              className="inline-block rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] active:transition-transform"
            >
              {t("finalCta")}
            </Link>
          </div>
        </div>
      </section>
      </main>
    </div>
  );
}

