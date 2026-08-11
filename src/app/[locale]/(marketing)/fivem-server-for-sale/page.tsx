import type { Metadata } from "next";
import Link from "next/link";
import { Check, ShieldCheck, AlertTriangle, ArrowRight } from "lucide-react";
import {
  breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, faqJsonLd,
  localeUrl, normalizeLocale, pageAlternates, SITE_URL,
} from "@/lib/seo-meta";
import { BUILD_PACKAGES } from "@/lib/build-packages";
import { localePathPrefix } from "@/i18n/config";

// New commercial page (docs/growth/COMMERCIAL-PAGES-BRIEF-2026-07-23.md,
// owner GO): "fivem server for sale" is 480/mo at KD 4, transactional, and the
// SERP is Etsy listings, anonymous pack sellers and off-intent hosting pages —
// zero accountable teams. This page owns "for sale"/"buy" intent; /services
// keeps "builds and development" phrasing and stays the checkout destination
// (cannibalization guard, brief). EN-only: NOT registered in LOCALIZED_PATHS.
//
// force-dynamic (same fix as /hire-fivem-developer and /custom-fivem-scripts,
// 2026-07-12): under force-static there is no per-request locale header at
// prerender time, so <html lang> bakes in wrong for non-en visits collapsing
// here. No DB reads on this page, so the render stays cheap.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

const TITLE = "FiveM Server for Sale: Ready-to-Launch Builds | FiveM Coach";
const DESCRIPTION =
  "Complete FiveM servers for sale, one-time from EUR 590: configured scripts, txAdmin, and full handover, built and supported by a named, accountable team.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: TITLE,
    description: DESCRIPTION,
    // EN-only by design: this path is NOT registered in LOCALIZED_PATHS, so
    // pageAlternates consolidates every locale onto the /en canonical and the
    // [locale] layout's blanket noindex handles the rest. No pageRobots call
    // here on purpose — it would return undefined for every locale (a no-op
    // that reads like the page is localized when it is not).
    alternates: pageAlternates(locale, "/fivem-server-for-sale"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      type: "website",
      url: localeUrl(locale, "/fivem-server-for-sale"),
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

// Ready-made vs built-for-you vs DIY (brief section 2). Honest trade-offs, same
// table shape as /hire-fivem-developer's venue comparison.
const ROUTES = [
  {
    route: "Cheap premade packs (Etsy, marketplace listings)",
    good: "Lowest sticker price, instant download, fine for a private test server with nobody counting on it.",
    bad: "Usually a zip of resources with no configuration, no support, and no way to check the code is original. Repackaged leaked scripts are common in this segment and break on the next framework update with nobody to call.",
  },
  {
    route: "Built-for-you (what we sell)",
    good: "Scoped in writing before you pay, configured and tested by a named team, 100% ownership of the server and any custom code, and 30 days of support after handoff.",
    bad: "Costs more than a marketplace download. If a bare zip of scripts is genuinely all you want, it is the cheaper option.",
  },
  {
    route: "DIY (build it yourself)",
    good: "Costs the least money. You learn the stack. Fine if your time is free and you enjoy the process.",
    bad: "Costs the most time, and mistakes during setup are the most common reason a launch stalls or a server never opens.",
  },
] as const;

// Section 3 (brief): the SERP's actual trust gap is the differentiator.
const SCAM_SIGNS = [
  {
    t: "No named team behind the listing",
    s: "An anonymous seller handle with no public track record has nothing to lose if the code breaks the day after you pay.",
  },
  {
    t: "No escrow, no payment protection",
    s: "Money sent directly to a forum account or a Discord DM is gone the moment it sends. There is no dispute process.",
  },
  {
    t: "The scripts are unverified or repackaged",
    s: "A cheap 'complete server' listing is sometimes leaked or reuploaded code with the original license stripped out. It demos fine, then breaks on the next update and cannot legally be supported.",
  },
  {
    t: "Nothing in writing",
    s: "What resources, what framework version, what happens after delivery: if none of it is written down before you pay, you have no way to hold the seller to it.",
  },
];

const DEMAND = [
  "A named team or company you can look up, not just a forum handle",
  "The exact scope, framework and resources in writing before you pay",
  "Clear ownership transfer of the server and any custom code at handoff",
  "A stated support window after delivery, not silence once you've paid",
];

const STEPS = [
  { t: "Kickoff", s: "Tell us your framework and what the server needs to do. We agree the exact scope in writing before any work starts." },
  { t: "Build", s: "We configure the framework, install and test the script stack, and set up txAdmin so you can manage the server day to day." },
  { t: "Review", s: "You see the server before launch. Changes inside the agreed scope are included; work outside it is quoted separately." },
  { t: "Launch", s: "Handover with documentation and full ownership: the server, its configuration, and any custom code we wrote are yours." },
  { t: "Support", s: "30 days of operator support after handoff. The Ship It Guarantee: not money-back, we keep working with you until it is delivered and live." },
];

const FAQ = [
  {
    q: "How much does a complete FiveM server cost?",
    a: "A complete, built-for-you FiveM server runs EUR 590 for a working base, EUR 1,490 for a branded launch with Discord and identity, or EUR 2,990 for a custom build with your own script source. All three are one-time payments, no subscription.",
  },
  {
    q: "How long does delivery take?",
    a: "The Launch-Ready Server ships in 10 to 14 days, the Branded Server Launch in 2 to 3 weeks, and the Custom Server Build in 3 to 4 weeks, confirmed at kickoff once the scope is set.",
  },
  {
    q: "Do I own the server and scripts?",
    a: "Yes, 100%. The server, its configuration, and any custom code we write for your project are yours at handoff, source included.",
  },
  {
    q: "Can I customize a package?",
    a: "Yes. Every package starts with a scope agreed at kickoff; changes inside that scope are included, and work beyond it is quoted separately before we start.",
  },
  {
    q: "Is buying a premade server pack safe?",
    a: "It can be, if the seller is a real, named team with a scope in writing. The risk in this market is anonymous sellers and repackaged leaked scripts with no support after you pay, not the idea of buying a pre-built server itself.",
  },
];

function buildProductsJsonLd(locale: string) {
  return BUILD_PACKAGES.map((p) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${p.name}: FiveM server for sale`,
    description: p.result,
    // GSC Merchant-listing check needs an image; packages have no per-SKU art,
    // the brand card is the honest asset (same pattern as /services).
    image: DEFAULT_OG_IMAGE,
    offers: {
      "@type": "Offer",
      price: (p.minors.EUR / 100).toFixed(2),
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}${localePathPrefix(locale)}/services#packages`,
    },
  }));
}

export default async function FivemServerForSalePage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "FiveM Server for Sale", path: "/fivem-server-for-sale" },
  ]);
  const faq = faqJsonLd(FAQ);
  const products = buildProductsJsonLd(locale);

  return (
    <div className="min-h-screen">
      {[...products, faq, breadcrumb].map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          FiveM servers for sale, built by an accountable team
        </h1>

        <p className="mt-6 rounded-xl border border-border bg-secondary p-4 text-[15px] leading-relaxed text-foreground/90 sm:p-5">
          A complete FiveM server for sale should include a configured FXServer running your chosen
          framework (ESX, QBCore, or Qbox), an installed script stack for jobs, housing and vehicles,
          txAdmin set up for day-to-day management, and a full handover with documentation, not just a
          zipped folder of resources. FiveM Coach builds and sells three such packages, one-time, from a
          named team: EUR 590 for the Launch-Ready Server, EUR 1,490 for the Branded Server Launch, and
          EUR 2,990 for the Custom Server Build with your own script source.
        </p>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          What you get in a complete server package
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {BUILD_PACKAGES.map((p) => (
            <div key={p.slug} className="rounded-xl border border-border bg-card p-5">
              <p className="font-semibold text-foreground">{p.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.delivery}</p>
              <p className="mt-2 font-display text-2xl font-bold text-foreground">
                EUR {(p.minors.EUR / 100).toFixed(0)}
              </p>
              <ul className="mt-3 space-y-1.5">
                {p.whatsIncluded.slice(0, 4).map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[13px] text-foreground/90">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2.6} /> {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <Link
          href={localeUrl(locale, "/services#packages")}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-center text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          See full packages and buy <ArrowRight className="h-4 w-4" />
        </Link>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          Ready-made vs built-for-you vs DIY
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
          There are three real ways to get a FiveM server running. Each one is the right answer for a
          different buyer.
        </p>
        <div className="mt-4 overflow-hidden rounded-xl border border-border">
          <div className="hidden sm:grid grid-cols-[1fr_1.1fr_1.1fr] bg-secondary text-[12px] font-semibold uppercase tracking-wide text-foreground/60">
            <div className="p-3">Route</div>
            <div className="p-3 border-l border-border">Where it wins</div>
            <div className="p-3 border-l border-border">Where it hurts</div>
          </div>
          {ROUTES.map((r) => (
            <div key={r.route} className="grid grid-cols-1 sm:grid-cols-[1fr_1.1fr_1.1fr] border-t border-border text-[13px]">
              <div className="p-3 font-medium text-foreground">{r.route}</div>
              <div className="p-3 sm:border-l border-border text-foreground/90">
                <span className="sm:hidden text-[11px] font-semibold uppercase tracking-wide text-foreground/50">Where it wins: </span>
                {r.good}
              </div>
              <div className="p-3 sm:border-l border-border text-foreground/75">
                <span className="sm:hidden text-[11px] font-semibold uppercase tracking-wide text-foreground/50">Where it hurts: </span>
                {r.bad}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
          Building it yourself? Start with{" "}
          <Link href={localeUrl(locale, "/learn/how-to-start-a-fivem-server")} className="text-accent hover:underline">
            How to Start a FiveM Server
          </Link>{" "}
          and run the free{" "}
          <Link href={localeUrl(locale, "/fivem-server-cost")} className="text-accent hover:underline">
            FiveM server cost calculator
          </Link>{" "}
          to see an honest budget first.
        </p>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          How to avoid scams when buying a FiveM server
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
          "FiveM server for sale" listings attract anonymous sellers because there is no platform
          checking the code or holding payment in escrow. The same four problems come up again and again.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SCAM_SIGNS.map((x) => (
            <div key={x.t} className="rounded-xl border border-border bg-card p-4">
              <p className="flex items-start gap-2 font-semibold text-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2.4} /> {x.t}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{x.s}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-xl border border-border bg-secondary p-5">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-accent" /> What to demand before you pay
          </p>
          <ul className="mt-3 space-y-1.5">
            {DEMAND.map((d) => (
              <li key={d} className="flex items-start gap-2 text-sm text-foreground/90">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2.6} /> {d}
              </li>
            ))}
          </ul>
        </div>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">How buying works here</h2>
        <ol className="mt-4 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold text-foreground">
                <span className="text-accent">{i + 1}.</span> {s.t}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.s}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">
          All sales are final; the guarantee is that we keep working with you until the server is
          delivered and live, not a cash refund.
        </p>

        <p className="mt-8 text-[14px] leading-relaxed text-foreground/85">
          Need something a package doesn&apos;t cover, or want to talk through the scope first?{" "}
          <Link href={localeUrl(locale, "/hire-fivem-developer")} className="text-accent hover:underline">
            Hire a FiveM developer
          </Link>{" "}
          for hourly, scoped work instead.
        </p>

        <h2 className="mt-12 font-display text-2xl font-bold text-foreground">Common questions</h2>
        <div className="mt-4 space-y-5">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold text-foreground">{f.q}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

