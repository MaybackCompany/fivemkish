import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { buildBreadcrumb, buildFaqPage } from "@/lib/jsonld";
import { localePathPrefix } from "@/i18n/config";

// B50: the Cfx Marketplace is the official in-client discovery storefront; checkout
// runs through Tebex (the official Cfx payment platform), so it is NOT a fee-free
// Tebex alternative. Reframe the moat: curation, support, and the build/coaching layer
// a raw listing platform does not provide. Captures the "cfx marketplace" query.
export const dynamic = "force-static";
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const title = "Cfx Marketplace vs Quasar: Where to Buy FiveM Scripts";
  const description =
    "The official Cfx marketplace is great for raw, low-fee listings. Quasar adds curation, support, and the help to actually ship your server.";
  return {
    title,
    description,
    alternates: pageAlternates(locale, "/compare/cfx-marketplace"),
    openGraph: { title, description, type: "article", images: defaultOgImages(title) },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// Objective facts only, both columns stated plainly. The Marketplace's genuine
// advantages (official, 0% platform fee) are printed as-is.
const ROWS = [
  { label: "What it is", cfx: "Official in-client discovery storefront; checkout runs through Tebex", quasar: "A curated catalog from the team behind 60,000+ scripts sold" },
  { label: "Cost model", cfx: "Pay per asset; 0% marketplace commission on the official platform", quasar: "Pay per script; coaching memberships are separate and optional" },
  { label: "Curation", cfx: "Open listings; you vet quality and compatibility yourself", quasar: "Vetted for quality and compatibility; we stand behind what we list" },
  { label: "Support", cfx: "Per-seller, varies", quasar: "One team for the whole catalog; Elite member tickets answered in under 24 hours Monday to Friday" },
  { label: "Beyond scripts", cfx: "A storefront", quasar: "Coaching, a roadmap within 48 hours of kickoff, and done-for-you builds" },
  { label: "Accountability", cfx: "Outcomes rest with each seller", quasar: "On done-for-you builds we keep working with you until the server is live (Ship It Guarantee)" },
  { label: "Track record", cfx: "Run by Cfx.re, the FiveM platform itself", quasar: "60,000+ scripts sold, 2,000+ servers launched" },
];

const FAQ = [
  {
    q: "Is the official Cfx Marketplace better than Quasar Store?",
    a: "They solve different problems. The Cfx Marketplace is the official in-client way to discover assets, with checkout handled by Tebex, the official Cfx payment platform. It solves discovery. The Quasar ecosystem solves the next problem: which scripts fit together, how to install them in the right order, and how to build and launch a stable server. That is curation plus support plus the build layer, not just a listing.",
  },
  {
    q: "Should I use the Cfx Marketplace or Quasar Store?",
    a: "They are not mutually exclusive. The Cfx Marketplace gives you native in-client discovery and payments still run through Tebex. Quasar Store gives you a curated, compatibility-checked catalog plus the coaching and build help to actually launch. Use the Marketplace to browse, and Quasar when you want vetted scripts and a team to help you ship.",
  },
];

export default async function CfxMarketplaceComparePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const url = `${SITE_URL}${localePathPrefix(locale)}/compare/cfx-marketplace`;
  const jsonLd = [
    buildFaqPage(FAQ),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
      { name: "Compare", item: `${SITE_URL}${localePathPrefix(locale)}/compare` },
      { name: "Cfx Marketplace", item: url },
    ]),
  ];

  return (
    <div className="min-h-screen">
      {jsonLd.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <nav className="mb-6 text-sm text-muted-foreground">
          <Link href={`${localePathPrefix(locale)}/compare`} className="transition-colors hover:text-foreground">Compare</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">Cfx Marketplace</span>
        </nav>

        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          Cfx Marketplace vs the Quasar ecosystem
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          The Cfx Marketplace is the official in-client way to discover scripts, with checkout
          handled by Tebex. It is great for finding assets. But buying scripts was never the hard
          part. Building a server that actually works is. Here is where each one fits.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Objective comparison of the Cfx Marketplace and the Quasar ecosystem
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-4 text-left font-semibold text-foreground">
                  <span className="sr-only">Dimension</span>
                </th>
                <th scope="col" className="p-4 text-left font-semibold text-foreground">Cfx Marketplace</th>
                <th scope="col" className="p-4 text-left font-semibold text-accent">Quasar ecosystem</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label} className="border-b border-border last:border-0">
                  <th scope="row" className="p-4 align-top text-left font-medium text-foreground">{r.label}</th>
                  <td className="p-4 align-top text-muted-foreground">{r.cfx}</td>
                  <td className="p-4 align-top text-foreground">{r.quasar}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Link
          href={`${localePathPrefix(locale)}/services`}
          className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-center text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          Browse the Quasar catalog <ArrowRight className="h-4 w-4" />
        </Link>

        <h2 className="mt-12 font-display text-2xl font-bold text-foreground">Common questions</h2>
        <div className="mt-4 space-y-5">
          {FAQ.map((f) => (
            <div key={f.q}>
              <p className="font-semibold text-foreground">{f.q}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

