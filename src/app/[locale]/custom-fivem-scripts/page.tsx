// Commercial landing for the "custom fivem scripts" query cluster (SEO audit
// 2026-07-12). Wears the landing-v2 token scope (.lv2-root: the landing's pure
// black canvas + surfaces) with the same shell as /pricing: LandingNav + main +
// SiteFooter + SiteSchema. Packages are the LIVE Script Build S/M/L SKUs read
// from the DB (same rows /services and checkout use) and EVERY price on the
// page (cards, short answer, FAQ text, Offer JSON-LD) derives from that one
// read, so no surface here can disagree with the charged price.
//
// Multilingual (plan 2026-07-12): all user-visible strings live in copy.ts;
// this file renders COPY[locale] ?? COPY.en and derives FAQ JSON-LD from the
// same object. A locale goes live via its copy entry + LOCALIZED_PATHS row.
// Copy rules: zero income claims, no emoji, no em-dashes, green only savings.
import "@/components/landing-v2/landing-v2.css";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Code2,
  FileCode2,
  MessageSquare,
  PackageCheck,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { LandingNav } from "@/components/about/LandingNav";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { db } from "@/lib/db";
import { localizedWebPageJsonLd, localeUrl, normalizeLocale, SITE_URL } from "@/lib/seo-meta";
import { formatMinorUnits, localizedAddonMinor, minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { buildBreadcrumb, buildFaqPage, buildServiceWithCatalog } from "@/lib/jsonld";
import { CUSTOM_SCRIPTS_COPY, fillSlots } from "./copy";

// Live SKU prices (DB read at request time, like /services).
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

// The slug list is the contract with the seed catalog
// (scripts/seed-script-builds.ts): if a slug changes there, change it here.
// Order matters: index 0/1/2 = small/medium/large = copy.builds.tiers order.
const BUILD_SLUGS = [
  "script-build-small",
  "script-build-medium",
  "script-build-large",
] as const;
const FEATURED_SLUG = "script-build-medium";
const PROCESS_ICONS: readonly LucideIcon[] = [MessageSquare, Code2, PackageCheck, ShieldCheck];

async function liveTierPrices() {
  // Same public arm the services catalog exposes. If the DB is unreachable,
  // fall back to the seeded USD-minor amounts (scripts/seed-script-builds.ts)
  // run through the SAME PPP conversion, so fallback and live never diverge.
  const rows = await db.product
    .findMany({
      where: { slug: { in: [...BUILD_SLUGS] }, isActive: true },
      select: { slug: true, title: true, price: true },
    })
    .catch(() => []);
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const FALLBACK_USD_MINOR: Record<string, number> = {
    "script-build-small": 19999,
    "script-build-medium": 49999,
    "script-build-large": 119999,
  };
  return BUILD_SLUGS.map((slug) => {
    const row = bySlug.get(slug);
    const usdMinor = row?.price ?? FALLBACK_USD_MINOR[slug];
    const eurMinor = localizedAddonMinor(usdMinor, "EUR");
    return {
      slug,
      featured: slug === FEATURED_SLUG,
      eurMinor,
      priceLabel: formatMinorUnits(eurMinor, "EUR"),
      available: Boolean(row),
    };
  });
}

export default async function CustomFivemScriptsPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const copy = CUSTOM_SCRIPTS_COPY[locale] ?? CUSTOM_SCRIPTS_COPY.en;
  const prices = await liveTierPrices();
  const slots = {
    small: prices[0].priceLabel,
    medium: prices[1].priceLabel,
    large: prices[2].priceLabel,
  };
  const tiers = prices.map((p, i) => ({ ...p, ...copy.builds.tiers[i] }));
  const faqItems = copy.faq.items.map(({ q, a }) => ({ q, a: fillSlots(a, slots) }));

  const webPageLd = localizedWebPageJsonLd(
    locale,
    "/custom-fivem-scripts",
    copy.meta.title,
    ["h1"],
  );

  const serviceLd = buildServiceWithCatalog({
    id: `${SITE_URL}/custom-fivem-scripts#service`,
    serviceType: "Custom FiveM script development",
    providerId: `${SITE_URL}/#organization`,
    areaServed: "Worldwide",
    description:
      "Custom FiveM scripts built to spec by the senior Quasar team: jobs, NUI interfaces, framework integrations, and full systems for ESX, QBCore, and QBox servers.",
    catalogName: "Script builds",
    offers: tiers.map((t) => ({
      name: t.name,
      description: t.fits[0],
      price: minorUnitsToMajorAmount(t.eurMinor, "EUR").toFixed(2),
      priceCurrency: "EUR",
      url: `${SITE_URL}/store/${t.slug}`,
    })),
  });
  const faqLd = buildFaqPage(faqItems);
  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}/` },
    { name: "Custom FiveM scripts", item: `${SITE_URL}/custom-fivem-scripts` },
  ]);

  return (
    <div className="lv2-root">
      <div className="lv2-content">
        <SiteSchema locale={locale} />
        {[webPageLd, serviceLd, faqLd, breadcrumb].map((schema, i) => (
          <script
            key={`cfs-jsonld-${i}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}
        <LandingNav />
        <main id="main-content" className="mx-auto w-full max-w-5xl px-6 pb-24 pt-14 md:pt-20">
          {/* Hero */}
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--text-dim)]">
              {copy.eyebrow}
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.08] text-[var(--text)] md:text-5xl">
              {copy.h1}
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-[var(--text-mute)]">
              {copy.sub}
            </p>
          </div>

          {/* GEO quick answer */}
          <div className="mt-8 max-w-3xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-[15px] leading-relaxed text-[var(--text-mute)]">
              <span className="font-semibold text-[var(--text)]">{copy.shortAnswerLabel}</span>{" "}
              {fillSlots(copy.shortAnswer, slots)}
            </p>
          </div>

          {/* Trust chips */}
          <div className="mt-6 flex flex-wrap gap-2">
            {copy.chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12px] font-medium text-[var(--text-mute)]"
              >
                {chip}
              </span>
            ))}
          </div>

          {/* Package cards: the page's signature block. Scope table IS the
              information; prices come from the live SKUs. */}
          <section className="mt-14" aria-labelledby="builds-heading">
            <h2 id="builds-heading" className="font-display text-2xl font-semibold text-[var(--text)] md:text-3xl">
              {copy.builds.heading}
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {tiers.map((tier) => (
                <div
                  key={tier.slug}
                  className={`flex flex-col rounded-2xl border bg-[var(--surface)] p-6 ${
                    tier.featured ? "border-[var(--orange)]/60" : "border-[var(--border)]"
                  }`}
                >
                  {tier.featured && (
                    <span className="mb-3 inline-flex w-fit rounded-full bg-[var(--orange)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--orange-fg)]">
                      {copy.builds.featuredBadge}
                    </span>
                  )}
                  <h3 className="font-display text-lg font-semibold text-[var(--text)]">{tier.name}</h3>
                  <p className="mt-1 font-display text-3xl font-bold text-[var(--text)]">
                    {tier.priceLabel}
                    <span className="ml-1 text-[13px] font-normal text-[var(--text-dim)]">{copy.builds.oneTime}</span>
                  </p>
                  <ul className="mt-4 flex-1 space-y-2.5">
                    {tier.fits.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-[var(--text-mute)]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--orange)]" strokeWidth={2.6} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-[12.5px] italic leading-relaxed text-[var(--text-dim)]">{tier.example}</p>
                  <Link
                    // If the SKU row is missing/inactive (fallback path), the
                    // store PDP would 404 — route those buyers to /apply where
                    // the team scopes it manually instead.
                    href={localeUrl(locale, tier.available ? `/store/${tier.slug}` : "/apply")}
                    className={`mt-5 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                      tier.featured
                        ? "bg-[var(--orange)] text-[var(--orange-fg)] hover:opacity-90"
                        : "border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    {fillSlots(tier.cta, { name: tier.name.toLowerCase() })} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[13px] text-[var(--text-dim)]">
              {copy.builds.sizerLead}{" "}
              <Link href={localeUrl(locale, "/apply")} className="text-[var(--orange)] hover:underline">
                {copy.builds.sizerLink}
              </Link>{" "}
              {copy.builds.sizerTail}
            </p>
          </section>

          {/* Process */}
          <section className="mt-16" aria-labelledby="process-heading">
            <h2 id="process-heading" className="font-display text-2xl font-semibold text-[var(--text)] md:text-3xl">
              {copy.process.heading}
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {copy.process.steps.map((step, i) => {
                const StepIcon = PROCESS_ICONS[i] ?? MessageSquare;
                return (
                  <div key={step.t} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--orange)]">
                        <StepIcon className="h-5 w-5" />
                      </span>
                      <p className="font-semibold text-[var(--text)]">
                        <span className="mr-1.5 font-mono text-[12px] text-[var(--text-dim)]">{i + 1}</span>
                        {step.t}
                      </p>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-mute)]">{step.s}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Capabilities */}
          <section className="mt-16" aria-labelledby="capabilities-heading">
            <h2 id="capabilities-heading" className="font-display text-2xl font-semibold text-[var(--text)] md:text-3xl">
              {copy.capabilities.heading}
            </h2>
            <ul className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {copy.capabilities.items.map((c) => (
                <li key={c} className="flex items-start gap-2.5 text-[14.5px] text-[var(--text-mute)]">
                  <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-[var(--orange)]" strokeWidth={2.4} />
                  {c}
                </li>
              ))}
            </ul>
          </section>

          {/* Honest routing: when custom is the wrong buy */}
          <section className="mt-16 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-8">
            <div className="flex items-start gap-4">
              <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--orange)] sm:flex">
                <FileCode2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold text-[var(--text)]">
                  {copy.wrongBuy.heading}
                </h2>
                <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[var(--text-mute)]">
                  {copy.wrongBuy.body}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href={localeUrl(locale, "/quasar-store-vs-custom-fivem-scripts")}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
                  >
                    {copy.wrongBuy.compareCta} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={localeUrl(locale, "/services")}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
                  >
                    {copy.wrongBuy.browseCta}
                  </Link>
                  <Link
                    href={localeUrl(locale, "/compare/cfx-marketplace")}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
                  >
                    {copy.wrongBuy.marketplaceCta}
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="mt-16" aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="font-display text-2xl font-semibold text-[var(--text)] md:text-3xl">
              {copy.faq.heading}
            </h2>
            <div className="mt-6 space-y-5">
              {faqItems.map((f) => (
                <div key={f.q} className="max-w-3xl">
                  <h3 className="font-semibold text-[var(--text)]">{f.q}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-mute)]">{f.a}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Final CTA + related paths */}
          <section className="mt-16 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center md:p-10">
            <h2 className="font-display text-2xl font-semibold text-[var(--text)] md:text-3xl">
              {copy.final.heading}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--text-mute)]">
              {copy.final.body}
            </p>
            <Link
              href={localeUrl(locale, "/apply")}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--orange)] px-7 py-3.5 text-sm font-semibold text-[var(--orange-fg)] transition-colors hover:opacity-90"
            >
              {copy.final.cta} <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-5 text-[13px] text-[var(--text-dim)]">
              {copy.final.relatedLead}{" "}
              <Link href={localeUrl(locale, "/services#packages")} className="text-[var(--orange)] hover:underline">
                {copy.final.relatedBuild}
              </Link>{" "}
              {copy.final.relatedOr}{" "}
              <Link href={localeUrl(locale, "/hire-fivem-developer")} className="text-[var(--orange)] hover:underline">
                {copy.final.relatedHire}
              </Link>
              .
            </p>
            {copy.deliveryNote ? (
              <p className="mt-4 text-[12px] text-[var(--text-dim)]">{copy.deliveryNote}</p>
            ) : null}
          </section>
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}

