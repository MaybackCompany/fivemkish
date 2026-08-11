import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";
import { Check, Clock, ShieldCheck, X, Zap } from "lucide-react";
import { db } from "@/lib/db";
import { localizedPath } from "@/lib/member-navigation";
import { localeUrl, NOINDEX_ROBOTS, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { XRAY_SLUG } from "@/lib/xray-slots";
import { buildBreadcrumb } from "@/lib/jsonld";
import { localePathPrefix, COOKIE_CURRENCY, DEFAULT_LOCALE, isTier1Currency, isZeroDecimal } from "@/i18n/config";
import {
  formatMinorUnits,
  localizedAddonMinor,
  minorUnitsToMajorAmount,
} from "@/lib/pricing-matrix";
import { deliveryLine, descriptionBullets } from "../product-presentation";
import {
  serviceDetail,
  SCOPE_TERM,
  SUPPORT_TERM,
  OWNERSHIP_TERM,
} from "@/lib/service-details";
import { storefrontMeta, CATEGORY_LABELS } from "@/lib/service-catalog";
import { getTranslations } from "next-intl/server";
import { getGuarantee, GUARANTEE_PARAMS } from "@/lib/service-guarantees";
import { operatorsForService } from "@/lib/service-operators";
import { OperatorAvatars } from "@/components/OperatorAvatars";
import { CalBookButton } from "@/components/CalEmbed";
import { CtaIndicator } from "@/components/landing-v2/icons";
// checkout-theme.css supplies the co-* brand tokens (grid backdrop, spotlight,
// co-cta pill, eyebrow) so the PDP reads as the same product as /services.
import "../../../checkout/checkout-theme.css";

export const dynamic = "force-dynamic";

const FALLBACK_DESCRIPTION =
  "One-time digital products for FiveM server owners and script creators. Secure Stripe checkout, instant access after purchase.";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await db.product.findUnique({ where: { slug } });
  if (!product || !product.isActive) {
    return { title: "Store | FiveM Coach" };
  }
  const description =
    product.outcomePromise ||
    product.description.replace(/\s+/g, " ").trim().slice(0, 160) ||
    FALLBACK_DESCRIPTION;
  return {
    title: `${product.title} | FiveM Coach`,
    description,
    // The X-Ray has a dedicated landing page (2026-08-09). Two indexable URLs
    // for one product is cannibalisation: they compete for the same query and
    // Google, not us, decides which one answers it. /server-xray wins because
    // that is the URL in the Tebex email and the Discord pin, and it survives a
    // catalogue rename. This PDP stays live and buyable, just not the canonical.
    alternates:
      slug === XRAY_SLUG
        ? { canonical: localeUrl(DEFAULT_LOCALE, "/server-xray") }
        : pageAlternates(locale, `/store/${slug}`),
    ...(product.type === "service" && !storefrontMeta(product.slug)
      ? { robots: NOINDEX_ROBOTS }
      : {}),
  };
}

function timelineSteps(deliveryChannel: string, isBook: boolean): string[] {
  if (isBook) {
    return [
      "Book a call with our team.",
      "We agree the scope and confirm the price before any charge.",
      "The work starts and updates land in your ticket.",
    ];
  }
  if (deliveryChannel === "ticket") {
    return [
      "Pay with secure Stripe checkout.",
      "A service ticket opens in your dashboard. Tell us about your server there.",
      "Your deliverable lands in that ticket on the timeline below.",
    ];
  }
  if (deliveryChannel === "discord") {
    return [
      "Pay with secure Stripe checkout.",
      "You get access to your private Discord channel.",
      "The work happens there with the team.",
    ];
  }
  return [
    "Pay with secure Stripe checkout.",
    "Access unlocks in your dashboard instantly.",
    "Start working through it right away.",
  ];
}

function SpecHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;

  const product = await db.product.findUnique({ where: { slug } });
  if (!product || !product.isActive) {
    notFound();
  }

  const cookieCurrency = (await cookies()).get(COOKIE_CURRENCY)?.value?.toUpperCase();
  const currency = cookieCurrency && isTier1Currency(cookieCurrency) ? cookieCurrency : "USD";
  const localizedPriceMinor = localizedAddonMinor(product.price, currency);
  const priceLabel = formatMinorUnits(localizedPriceMinor, currency);

  const bullets = descriptionBullets(product.description);
  const detail = serviceDetail(product.slug);
  const meta = storefrontMeta(product.slug);
  const guarantee = getGuarantee(product.slug);
  // Only keyed entries render: see ServiceCard. No explicit locale: the param is
  // a plain string and next-intl wants the Locale union, and this page is
  // already dynamic (it reads cookies above), so the request locale resolves
  // from context without a cast.
  const tRoot = await getTranslations();
  const guaranteeText = guarantee?.guaranteeKey
    ? tRoot(guarantee.guaranteeKey, GUARANTEE_PARAMS)
    : null;
  const operators = operatorsForService(product.slug);
  const categoryLabel = meta ? CATEGORY_LABELS[meta.category] : null;
  const isBook = meta?.cta === "book";
  const steps = timelineSteps(product.deliveryChannel, isBook);
  const delivery = deliveryLine(product.deliveryChannel, product.type);
  const isInstant = product.deliveryChannel === "instant";
  const priceMode = meta?.priceMode ?? "fixed";
  const displayPrice =
    priceMode === "from"
      ? `From ${priceLabel}`
      : priceMode === "monthly"
        ? `${priceLabel}/mo`
        : priceMode === "hourly"
          ? `${priceLabel}/hr`
          : priceLabel;
  const priceCaption =
    priceMode === "monthly"
      ? "Billed monthly"
      : priceMode === "hourly"
        ? "Billed per hour"
        : priceMode === "from"
          ? "Final price confirmed on your call"
          : "One-time payment";
  const whatYouGet = detail?.deliverables ?? bullets;

  const productImage = product.coverImage || `${SITE_URL}/logos/logoazul.webp`;
  const productUrl = `${SITE_URL}${localePathPrefix(locale)}/store/${product.slug}`;
  const PRICE_VALID_DAYS = 30;
  const priceValidUntil = new Date(Date.now() + PRICE_VALID_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    name: product.title,
    description: product.outcomePromise || product.description.replace(/\s+/g, " ").trim().slice(0, 300),
    image: productImage,
    sku: product.id,
    brand: { "@type": "Brand", name: "Quasar" },
    ...(detail ? { serviceOutput: detail.deliverables } : {}),
    offers: {
      "@type": "Offer",
      price: minorUnitsToMajorAmount(localizedPriceMinor, currency).toFixed(
        isZeroDecimal(currency) ? 0 : 2,
      ),
      priceCurrency: currency,
      priceValidUntil,
      availability: "https://schema.org/InStock",
      url: productUrl,
    },
  };
  // BreadcrumbList mirroring the visible trail (Services / Category / Product),
  // rooted at Home like the rest of the site's breadcrumb schema.
  const breadcrumbLd = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
    { name: "Services", item: `${SITE_URL}${localePathPrefix(locale)}/services` },
    ...(categoryLabel
      ? [{ name: categoryLabel, item: `${SITE_URL}${localePathPrefix(locale)}/services#store` }]
      : []),
    { name: product.title, item: productUrl },
  ]);

  return (
    <div className="checkout-brand relative min-h-screen bg-background">
      <div className="co-bg-grid co-bg-grid--page" aria-hidden />
      <div className="co-spotlight" aria-hidden />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <main id="main-content" className="relative mx-auto max-w-5xl px-6 py-10 pb-28 lg:pb-10">
        {/* Breadcrumb: Services / Category / Product */}
        <nav className="mb-7 flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
          <Link href={localizedPath(locale, "/services")} className="transition-colors hover:text-foreground">Services</Link>
          {categoryLabel && (
            <>
              <span aria-hidden>/</span>
              <Link href={localizedPath(locale, "/services#store")} className="transition-colors hover:text-foreground">{categoryLabel}</Link>
            </>
          )}
          <span aria-hidden>/</span>
          <span className="text-foreground">{product.title}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* LEFT — identity + spec */}
          <div>
            <header>
              {categoryLabel && (
                <span className="co-eyebrow"><span className="co-dot" />{categoryLabel}</span>
              )}
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {product.title}
              </h1>
              {product.outcomePromise && (
                <p className="mt-3 max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground">
                  {product.outcomePromise}
                </p>
              )}
              {operators.length > 0 && (
                <div className="mt-4">
                  <OperatorAvatars operators={operators} />
                </div>
              )}
            </header>

            {whatYouGet.length > 0 && (
              <section className="mt-8">
                <SpecHeading>What you get</SpecHeading>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {whatYouGet.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-foreground/85">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {detail && (detail.requirements.length > 0 || detail.notIncluded.length > 0) && (
              <div className="mt-8 grid gap-8 sm:grid-cols-2">
                {detail.requirements.length > 0 && (
                  <section>
                    <SpecHeading>What we need from you</SpecHeading>
                    <ul className="mt-3 space-y-2">
                      {detail.requirements.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-foreground/85">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {detail.notIncluded.length > 0 && (
                  <section>
                    <SpecHeading>Not included</SpecHeading>
                    <ul className="mt-3 space-y-2">
                      {detail.notIncluded.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-muted-foreground">
                          <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            <section className="mt-8">
              <SpecHeading>How it works</SpecHeading>
              <ol className="mt-3 space-y-2.5">
                {steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-3 text-[13.5px] leading-relaxed text-muted-foreground">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Universal terms — compact, not one box per term */}
            <section className="mt-8 border-t border-[var(--border)] pt-6">
              <div className="grid gap-5 sm:grid-cols-3">
                {[
                  { t: "Scope & revisions", d: SCOPE_TERM },
                  { t: "Support", d: SUPPORT_TERM },
                  { t: "Ownership", d: OWNERSHIP_TERM },
                ].map((x) => (
                  <div key={x.t}>
                    <p className="text-[12.5px] font-semibold text-foreground">{x.t}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{x.d}</p>
                  </div>
                ))}
              </div>
              {product.ticketInstructions && (
                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <p className="text-[12.5px] font-semibold text-foreground">What do I need to provide?</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{product.ticketInstructions}</p>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT — sticky buy box, price + CTA above the fold */}
          <aside className="lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[color-mix(in_oklab,var(--surface)_80%,transparent)] p-6">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-display text-3xl font-bold tabular-nums text-foreground">{displayPrice}</span>
              </div>
              <p className="mt-1 text-[12px] text-muted-foreground">{priceCaption}</p>

              {guarantee?.sla && (
                <div className="mt-3 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  {guarantee.sla}
                </div>
              )}

              {guaranteeText && (
                <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                  {guaranteeText}
                </p>
              )}

              <div className="mt-5">
                {isBook ? (
                  <CalBookButton
                    calLink="kishi/fivemaudit"
                    config={{ notes: `Service: ${product.title}` }}
                    className="co-cta flex h-11 w-full items-center justify-center gap-1.5 px-6 text-sm"
                  >
                    Book a call
                    <CtaIndicator />
                  </CalBookButton>
                ) : (
                  <Link
                    href={localizedPath(locale, `/checkout?productId=${product.id}`)}
                    className="co-cta flex h-11 w-full items-center justify-center gap-1.5 px-6 text-sm"
                  >
                    Get for {priceLabel}
                    <CtaIndicator />
                  </Link>
                )}
              </div>

              <p className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 text-[11.5px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                Covered by the Ship It Guarantee.
                <Link href={localizedPath(locale, "/refund")} className="font-medium text-foreground underline underline-offset-2 hover:text-accent">
                  Refund policy
                </Link>
              </p>

              <div className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-4 text-[11.5px] text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  Secure payment via Stripe
                </div>
                <div className="flex items-center gap-1.5">
                  {isInstant ? (
                    <Zap className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  )}
                  {delivery}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile sticky purchase bar (2026-07-20 redesign): price + the ONE CTA
          pinned to the viewport bottom below lg, where the desktop buy rail is
          out of reach. Same glass surface as the storefront cards. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-strong)] bg-[color-mix(in_oklab,var(--surface)_82%,transparent)] px-4 py-3 backdrop-blur-[10px] lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-bold tabular-nums text-foreground">{displayPrice}</div>
            <div className="truncate text-[11px] text-muted-foreground">{priceCaption}</div>
          </div>
          {isBook ? (
            <CalBookButton
              calLink="kishi/fivemaudit"
              config={{ notes: `Service: ${product.title}` }}
              className="co-cta inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-5 text-sm"
            >
              Book a call
              <CtaIndicator />
            </CalBookButton>
          ) : (
            <Link
              href={localizedPath(locale, `/checkout?productId=${product.id}`)}
              className="co-cta inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-5 text-sm"
            >
              Get for {priceLabel}
              <CtaIndicator />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

