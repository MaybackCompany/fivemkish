import type { Metadata } from "next";
import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { FRAMEWORKS, PAIRS } from "@/content/compatibility/registry";
import { DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { buildBreadcrumb, buildFaqPage, buildNamedItemList } from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import { localePathPrefix } from "@/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title:
      "FiveM Framework Compatibility, ESX, QBCore, QBox, Standalone | FiveM Coach",
    description:
      "Choose between ESX, QBCore, QBox, and standalone FiveM development. Side-by-side framework matrix, head-to-head comparisons, and the FiveM Coach support depth for each.",
    alternates: pageAlternates(locale, "/compatibility"),
    openGraph: {
      title: "FiveM Framework Compatibility, Hub",
      description:
        "ESX vs QBCore vs QBox vs standalone, full comparison matrix and decision guide.",
      url: localeUrl(locale, "/compatibility"),
      type: "website",
      images: defaultOgImages("FiveM Framework Compatibility, Hub"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

const HUB_FAQ = [
  {
    q: "Which FiveM framework should I pick in 2026?",
    a: "ESX if you have a script catalog you can't easily port. QBCore for a modern, opinionated start with broad ecosystem support. QBox for a greenfield server wanting the leanest, ox-library-enforced base. Standalone for single-purpose servers. The /compatibility/<a>-vs-<b> pages walk through the trade-offs in detail.",
  },
  {
    q: "Does FiveM Coach by Quasar support all four?",
    a: "Yes, ESX, QBCore, and QBox are first-class targets for the Developer path and Elite weekly code review. Standalone Lua, NUI, and ox_lib patterns are framework-agnostic and covered by the same curriculum.",
  },
  {
    q: "Can I switch frameworks later?",
    a: "Technically yes, but cross-family migrations (ESX ↔ QBCore, ESX ↔ QBox) are multi-week efforts because the player object, event names, inventory schema, and metadata patterns all change. Pick well now to avoid that bill later.",
  },
  {
    q: "Are these the only FiveM frameworks?",
    a: "These are the four with meaningful 2025-2026 production share. vRP exists historically but has lost active community attention; bespoke in-house frameworks exist on large RP servers but aren't broadly available.",
  },
];

function buildHubJsonLd(locale: string) {
  const pageUrl = `${SITE_URL}${localePathPrefix(locale)}/compatibility`;
  const itemList = buildNamedItemList({
    name: "FiveM Framework Compatibility by FiveM Coach",
    description:
      "Hub linking to per-framework deep dives and head-to-head pair comparisons for the four FiveM development substrates.",
    numberOfItems: FRAMEWORKS.length + PAIRS.length,
    elements: [
      ...FRAMEWORKS.map((f) => ({
        url: `${pageUrl}/framework/${f.slug}`,
        name: f.name,
      })),
      ...PAIRS.map((p) => ({
        url: `${pageUrl}/${p.slug}`,
        name: `${p.a.toUpperCase()} vs ${p.b.toUpperCase()}`,
      })),
    ],
  });

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
    { name: "Compatibility", item: pageUrl },
  ]);

  const faqPage = buildFaqPage(HUB_FAQ);

  return [itemList, breadcrumb, faqPage];
}

export default async function CompatibilityHubPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const jsonLd = buildHubJsonLd(locale);

  return (
    <div className="min-h-screen">
      {jsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main className="mx-auto max-w-5xl px-4 md:px-8">
        {/* Hero */}
        <section className="py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
              Framework Compatibility
            </p>
            <h1 className="font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
              ESX, QBCore, QBox, or standalone, pick the right substrate before
              you write a line of code
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              The framework you choose decides 80% of every architectural
              decision after it. This hub compares the four FiveM substrates
              that matter in 2026, links to a deep dive on each, and walks you
              through every head-to-head pair so the choice is made with the
              real trade-offs in front of you.
            </p>
          </div>
        </section>

        {/* Framework matrix */}
        <section className="pb-12">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Framework matrix
          </h2>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/30">
                <tr>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    Framework
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    Player API
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    Default inventory
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    Database
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground text-right">
                    Academy
                  </th>
                </tr>
              </thead>
              <tbody>
                {FRAMEWORKS.map((f) => (
                  <tr key={f.slug} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-4">
                      <Link
                        href={localizedPath(locale, `/compatibility/framework/${f.slug}`)}
                        className="font-display font-semibold text-foreground hover:text-accent transition-colors"
                      >
                        {f.name}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {f.popularityLabel}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {f.coreObjectAccess}
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {f.inventoryDefault}
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {f.databaseLayer}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          f.academyCoverage === "full"
                            ? "bg-success/10 text-success"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                        {f.academyCoverage === "full" ? "Full" : "Partial"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Framework cards */}
        <section className="pb-12">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Per-framework deep dives
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {FRAMEWORKS.map((f) => (
              <Link
                key={f.slug}
                href={localizedPath(locale, `/compatibility/framework/${f.slug}`)}
                className="group block rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/40"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {f.name}
                  </h3>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  {f.tagline}
                </p>
                <p className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Released {f.releasedYear} · {f.maintainer}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Pair comparisons */}
        <section className="pb-12">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Head-to-head comparisons
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            When you&apos;re narrowed to two candidates, these pages walk
            through the decision with real trade-offs (not vibes).
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PAIRS.map((p) => (
              <Link
                key={p.slug}
                href={localizedPath(locale, `/compatibility/${p.slug}`)}
                className="group flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-accent/40"
              >
                <span className="font-display text-sm font-semibold text-foreground">
                  {p.a.toUpperCase()} vs {p.b.toUpperCase()}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="pb-16">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Common questions
          </h2>
          <dl className="space-y-5 rounded-xl border border-border bg-card p-6">
            {HUB_FAQ.map(({ q, a }) => (
              <div key={q}>
                <dt className="font-display text-sm font-semibold text-foreground">
                  {q}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {a}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* CTA */}
        <section className="pb-16">
          <div className="rounded-2xl border border-border bg-secondary/40 p-6 text-center md:p-10">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Need help picking, or porting?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              FiveM Coach by Quasar is coaching, not just content. Book the free
              assessment and we&apos;ll route you to the framework that
              actually fits your project, team, and timeline.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={localizedPath(locale, "/audit")}
                className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Take the free assessment
              </Link>
              <Link
                href={localizedPath(locale, "/#pricing")}
                className="rounded-lg border-2 border-primary px-6 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                See pricing
              </Link>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}

