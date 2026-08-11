import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Check, ShieldCheck, Clock, Code, ArrowRight, Play } from "lucide-react";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localizedWebPageJsonLd, localeUrl, localizedPageMetadata, normalizeLocale, SITE_URL } from "@/lib/seo-meta";
import { ProofStatsBand } from "@/components/marketing/ProofStatsBand";
import { OPERATORS } from "@/data/operators";
import { QUASAR_VIDEOS, showcaseThumb } from "@/data/quasar-showcases";
import { TESTIMONIALS } from "@/data/testimonials";
import { HIRE_DEV_COPY } from "./copy";

// B30 + 2026-07-10 keyword-research P1: dedicated landing for the high-intent
// "hire a FiveM developer" query, rebuilt as BUYER EDUCATION (vetting
// checklist, market price benchmarks, red flags) because the SERP is thin
// marketplace tag pages and nobody educates the buyer. Concedes real
// marketplace trade-offs (no zero-loss table). Routes to Apply.
//
// Multilingual (plan 2026-07-12): all user-visible strings live in copy.ts;
// FAQ JSON-LD derives from the same object. A locale goes live via its copy
// entry + LOCALIZED_PATHS registration.
//
// force-dynamic (SEO fix 2026-07-12): the root layout resolves <html lang>
// via next-intl getLocale(). Under force-static there is no middleware
// request header at prerender time and the root layout renders before
// [locale]/layout's setRequestLocale, so every locale baked lang="en" into
// the static HTML while the body was translated. Dynamic rendering reads the
// per-request locale header, same as /custom-fivem-scripts (which is correct
// for this exact reason). No DB reads here, so the render is cheap.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const copy = HIRE_DEV_COPY[locale] ?? HIRE_DEV_COPY.en;
  return {
    title: copy.meta.title,
    description: copy.meta.description,
    ...localizedPageMetadata(locale, "/hire-fivem-developer"),
    openGraph: { title: copy.meta.title, description: copy.meta.description, type: "website", url: localeUrl(locale, "/hire-fivem-developer"), images: defaultOgImages(copy.meta.title) },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

const CARD_ICONS = [Code, Clock, ShieldCheck] as const;

// Real, attributed testimonials from the shared SSOT (src/data/testimonials.ts),
// selected + ordered to lead with build/dev-service feedback rather than pure
// coaching. No fabricated reviews, and no AggregateRating JSON-LD (the site's
// review count is unverifiable and its schema was deliberately removed).
const HIRE_REVIEWS = ["IC3 Roleplay", "Nillie", "Revoria", "Synapsenkopf", "Cryvie", "Grady"].flatMap(
  (name) => {
    const found = TESTIMONIALS.find((t) => t.name === name);
    return found ? [found] : [];
  },
);

export default async function HireFivemDeveloperPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const copy = HIRE_DEV_COPY[locale] ?? HIRE_DEV_COPY.en;
  const apply = localeUrl(locale, "/apply");
  const webPageLd = localizedWebPageJsonLd(
    locale,
    "/hire-fivem-developer",
    copy.meta.title,
    ["h1"],
  );
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: copy.faq.items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const serviceLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    // M4: stable @id (locale-invariant, mirrors custom-fivem-scripts) so every
    // locale variant of this page consolidates into ONE Service entity.
    "@id": `${SITE_URL}/hire-fivem-developer#service`,
    serviceType: "FiveM development",
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: "Worldwide",
    description:
      "Done-for-you FiveM development: custom scripts, server setup, Tebex, and performance work from the team behind Quasar Store.",
    url: localeUrl(locale, "/hire-fivem-developer"),
    // Structured catalog of what the service delivers (no prices: scoped,
    // quote-per-build). Strengthens the commercial Service entity for Google and
    // the AI Overviews that appear on "hire/for-hire FiveM developer" queries.
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "FiveM development services",
      itemListElement: [
        "Custom Lua scripts and resources",
        "ESX, QBCore, and Qbox framework integration",
        "Server configuration and launch setup",
        "Tebex store and monetization setup",
        "Performance fixes and resource cleanup",
        "Full done-for-you server builds",
      ].map((name) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name },
      })),
    },
  };
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "Hire a FiveM developer", path: "/hire-fivem-developer" },
  ]);

  return (
    <div className="min-h-screen">
      {[webPageLd, faqLd, serviceLd, breadcrumb].map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          {copy.h1}
        </h1>

        <p className="mt-6 rounded-xl border border-border bg-secondary p-4 text-[15px] leading-relaxed text-foreground/90 sm:p-5">
          <span className="font-semibold">{copy.shortAnswerLabel}</span> {copy.shortAnswer}
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {copy.valueCards.map((c, i) => {
            const CardIcon = CARD_ICONS[i] ?? Code;
            return (
              <div key={c.t} className="rounded-xl border border-border bg-card p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <CardIcon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-semibold text-foreground">{c.t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{c.s}</p>
              </div>
            );
          })}
        </div>

        {copy.visuals ? (
          <div className="mt-10">
            <ProofStatsBand lead={copy.visuals.proofLead} />
          </div>
        ) : null}

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          {copy.whatIs.heading}
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
          {copy.whatIs.body}
        </p>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          {copy.venues.heading}
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
          {copy.venues.intro}
        </p>
        <div className="mt-4 overflow-hidden rounded-xl border border-border">
          <div className="hidden sm:grid grid-cols-[1fr_1.1fr_1.1fr] bg-secondary text-[12px] font-semibold uppercase tracking-wide text-foreground/60">
            <div className="p-3">{copy.venues.colVenue}</div>
            <div className="p-3 border-l border-border">{copy.venues.colGood}</div>
            <div className="p-3 border-l border-border">{copy.venues.colBad}</div>
          </div>
          {copy.venues.rows.map((r) => (
            <div key={r.venue} className="grid grid-cols-1 sm:grid-cols-[1fr_1.1fr_1.1fr] border-t border-border text-[13px]">
              <div className="p-3 font-medium text-foreground">{r.venue}</div>
              <div className="p-3 sm:border-l border-border text-foreground/90">
                <span className="sm:hidden text-[11px] font-semibold uppercase tracking-wide text-foreground/50">{copy.venues.goodLabel}</span>
                {r.good}
              </div>
              <div className="p-3 sm:border-l border-border text-foreground/75">
                <span className="sm:hidden text-[11px] font-semibold uppercase tracking-wide text-foreground/50">{copy.venues.badLabel}</span>
                {r.bad}
              </div>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          {copy.checklist.heading}
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
          {copy.checklist.intro}
        </p>
        <ol className="mt-4 space-y-3">
          {copy.checklist.items.map((c, i) => (
            <li key={c.t} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold text-foreground">
                <span className="text-accent">{i + 1}.</span> {c.t}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.s}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 rounded-xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-semibold text-foreground">{copy.whatWeBuild.heading}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {copy.whatWeBuild.items.map((x) => (
              <li key={x} className="flex items-start gap-2 text-sm text-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2.6} /> {x}
              </li>
            ))}
          </ul>
        </div>

        {copy.visuals ? (
          <section className="mt-12">
            <h2 className="font-display text-xl font-bold text-foreground">{copy.visuals.videosHeading}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{copy.visuals.videosSub}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
              {QUASAR_VIDEOS.slice(0, 6).map((v) => (
                <a
                  key={v.id}
                  href={`https://www.youtube.com/watch?v=${v.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative overflow-hidden rounded-xl border border-border bg-card transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40"
                  aria-label={`${v.title}, Quasar Store product showcase on YouTube`}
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
        ) : null}

        {copy.process ? (
          <>
            <h2 className="mt-12 font-display text-xl font-bold text-foreground">
              {copy.process.heading}
            </h2>
            <ol className="mt-4 space-y-3">
              {copy.process.steps.map((s, i) => (
                <li key={s.t} className="rounded-xl border border-border bg-card p-4">
                  <p className="font-semibold text-foreground">
                    <span className="text-accent">{i + 1}.</span> {s.t}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.s}</p>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {copy.visuals ? (
          <section className="mt-12">
            <h2 className="font-display text-xl font-bold text-foreground">{copy.visuals.teamHeading}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{copy.visuals.teamSub}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              {OPERATORS.map((op) => (
                <div key={op.id} className="flex flex-col items-center rounded-xl border border-border bg-card p-4 text-center">
                  <Image
                    src={op.img}
                    alt={op.name}
                    width={56}
                    height={56}
                    className="h-14 w-14 rounded-full object-cover"
                  />
                  <p className="mt-3 font-semibold text-foreground">{op.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{op.title}</p>
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80">{op.creds}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {copy.visuals ? (
          <section className="mt-12">
            <h2 className="font-display text-xl font-bold text-foreground">{copy.visuals.reviewsHeading}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{copy.visuals.reviewsSub}</p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {HIRE_REVIEWS.map((t) => (
                <figure key={t.name} className="rounded-xl border border-border bg-card p-5">
                  <blockquote className="text-sm leading-relaxed text-foreground/90">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-3 flex items-center gap-2.5">
                    <Image
                      src={t.avatar}
                      alt={t.name}
                      width={36}
                      height={36}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                    <span className="text-xs">
                      <span className="block font-semibold text-foreground">{t.name}</span>
                      <span className="block text-muted-foreground">{t.role}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        <Link
          href={apply}
          className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-center text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          {copy.cta} <ArrowRight className="h-4 w-4" />
        </Link>

        <p className="mt-6 text-[14px] leading-relaxed text-foreground/85">
          {copy.related.lead}{" "}
          <Link href={localeUrl(locale, "/custom-fivem-scripts")} className="text-accent hover:underline">
            {copy.related.customLink}
          </Link>{" "}
          {copy.related.mid}{" "}
          <Link href={localeUrl(locale, "/services#packages")} className="text-accent hover:underline">
            {copy.related.buildLink}
          </Link>
          {copy.related.comma}{" "}
          <Link href={localeUrl(locale, "/learn/best-fivem-scripts-stack")} className="text-accent hover:underline">
            {copy.related.stackLink}
          </Link>
          {copy.related.orBrowse}{" "}
          <Link href={localeUrl(locale, "/services")} className="text-accent hover:underline">
            {copy.related.storeLink}
          </Link>{" "}
          {copy.related.tail}
        </p>

        <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
          {copy.compareRoutes.lead}{" "}
          <Link href={localeUrl(locale, "/compare/freelancers")} className="text-accent hover:underline">
            {copy.compareRoutes.link}
          </Link>
          .
        </p>

        {copy.forSale ? (
          <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
            {copy.forSale.lead}{" "}
            <Link href={localeUrl(locale, "/fivem-server-for-sale")} className="text-accent hover:underline">
              {copy.forSale.link}
            </Link>{" "}
            {copy.forSale.tail}
          </p>
        ) : null}

        <h2 className="mt-12 font-display text-2xl font-bold text-foreground">{copy.faq.heading}</h2>
        <div className="mt-4 space-y-5">
          {copy.faq.items.map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold text-foreground">{f.q}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>

        {copy.deliveryNote ? (
          <p className="mt-8 text-[12.5px] leading-relaxed text-muted-foreground">{copy.deliveryNote}</p>
        ) : null}
      </main>
    </div>
  );
}

