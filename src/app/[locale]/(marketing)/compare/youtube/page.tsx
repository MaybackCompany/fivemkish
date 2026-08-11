import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Check, X } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { buildFaqPage } from "@/lib/jsonld";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";
import { localePathPrefix } from "@/i18n/config";

export const dynamic = "force-static";
export const revalidate = 3600;

// Single-source price (same matrix /for/developers reads), EUR display.
const BUILDER_MO_EUR = formatMinorUnits(
  Math.round(PRICING.pro.yearly.EUR / 12),
  "EUR",
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "FiveM Coach vs Free YouTube Tutorials",
    description:
      "YouTube is free but scattered, outdates fast, and never answers your exact error. When to start there, and when owners get further with FiveM Coach.",
    alternates: pageAlternates(locale, "/compare/youtube"),
    openGraph: {
      type: "article",
      url: localeUrl(locale, "/compare/youtube"),
      title: "FiveM Coach vs Free YouTube Tutorials",
      description:
        "When free videos are enough, and when owners get further with direct access to the team behind the biggest FiveM store.",
      images: defaultOgImages("FiveM Coach vs Free YouTube Tutorials"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// Owner-outcome rows. YouTube keeps its side-by-side table format (the one
// structure distinct to this page) but the frame is "your server", not "learn".
const COMPARISON_ROWS = [
  {
    label: "Your exact error",
    youtube: "Never answered. No video knows your console.",
    quasar: "Ask the operators, get an answer for your server",
  },
  {
    label: "Staying current",
    youtube: "Outdates fast, and you cannot tell which clip is stale",
    quasar: "Playbooks kept current as FiveM and frameworks shift",
  },
  {
    label: "A path, not fragments",
    youtube: "You stitch a curriculum out of unrelated clips",
    quasar: "A path matched to where your server is right now",
  },
  {
    label: "Getting to live",
    youtube: "No one is accountable if you stall",
    quasar: "Ship It Guarantee: Elite guides every step; Enterprise delivers as agreed",
  },
  {
    label: "Filling it after launch",
    youtube: "Rarely covered. The video ends at launch",
    quasar: "Retention playbooks from the team behind the store",
  },
] as const;

// Objective facts table: factual dimensions only, both columns stated plainly.
// YouTube's genuine advantages (free, huge reach) are printed as-is.
const FACT_ROWS = [
  {
    label: "Cost model",
    youtube: "Free, ad-supported",
    coach:
      "Paid membership tiers (Builder, Elite); current prices on the pricing page",
  },
  {
    label: "Format",
    youtube: "Self-serve videos from independent creators",
    coach:
      "Step-by-step guides and playbooks, plus direct answers about your server",
  },
  {
    label: "Support channel",
    youtube: "Comment sections; a reply is never guaranteed",
    coach:
      "Private tickets on Elite, answered in under 24 hours Monday to Friday; Dev Help channel on Builder",
  },
  {
    label: "Freshness",
    youtube: "Videos stay as uploaded; you judge what is stale",
    coach: "Playbooks updated as FiveM and the frameworks change",
  },
  {
    label: "Accountability",
    youtube: "None; nobody owns whether your server ships",
    coach:
      "Ship It Guarantee: Elite backs your build with roadmap, reviews, and answers; Enterprise builds until the agreed server is delivered",
  },
  {
    label: "Community",
    youtube: "Open comments and the largest audience of any option here",
    coach: "Members-only community; monthly live sessions on Elite",
  },
  {
    label: "Who is behind it",
    youtube: "Thousands of independent creators; quality varies",
    coach: "The team behind 60,000+ scripts sold and 2,000+ servers launched",
  },
] as const;

// Visible FAQ + FAQPage JSON-LD derive from this one list (same single-source
// pattern as the sibling compare pages), so schema cannot drift from the page.
// YouTube's genuine strengths are stated plainly; no straw-manning.
const FAQ = [
  {
    q: "Can I get a FiveM server live with free YouTube tutorials alone?",
    a: "Yes, plenty of owners have, especially for a hobby server with no deadline. Tutorials cover txAdmin setup, framework installs, and common scripts well. The catch is time and freshness: you assemble the curriculum yourself, and you cannot always tell which video predates the framework version you are running.",
  },
  {
    q: "What can a YouTube video not do for my server?",
    a: "Review your actual server. A recorded video does not know your console error, your resource list, your framework version, or the conflict between two scripts you installed last week. When the tutorial's happy path and your server diverge, you are back to guessing.",
  },
  {
    q: "When does structured coaching beat free videos?",
    a: "When you have a real deadline, a stack you cannot debug alone, or a launch that has already stalled. Videos teach the general case; coaching answers your specific one, with a path matched to where your server is and someone accountable for it going live. FiveM Coach memberships exist for exactly that point.",
  },
  {
    q: "Should I stop using YouTube if I join FiveM Coach?",
    a: "No. Keep using it for first looks and one-off how-tos, it is genuinely good at those. Membership replaces the parts YouTube cannot do: answers about your exact server, playbooks kept current, and the Ship It Guarantee on Elite and Enterprise.",
  },
] as const;

export default async function CompareYouTubePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Compare", path: "/compare" },
    { name: "YouTube", path: "/compare/youtube" },
  ]);
  const faqJsonLd = buildFaqPage(FAQ.map(({ q, a }) => ({ q, a })));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <main id="main-content" className="min-h-screen">
        {/* Visible breadcrumb: crawlable link back to the /compare hub (same
            pattern as compare/cfx-marketplace) */}
        <nav className="mx-auto max-w-3xl px-4 pt-8 text-sm text-muted-foreground md:px-8">
          <Link href={`${localePathPrefix(locale)}/compare`} className="transition-colors hover:text-foreground">Compare</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">YouTube</span>
        </nav>
        {/* Hero: owner outcome, centered (this page's signature layout) */}
        <section className="px-4 md:px-8 py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-semibold font-display leading-[1.15] text-foreground tracking-tight">
              Free and infinite, but never your server
            </h1>
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed max-w-2xl mx-auto md:text-base">
              YouTube has a clip for everything except the error in your console
              tonight. It is scattered, it goes stale, and it never answers your
              exact question. FiveM Coach is direct access to the team behind the
              biggest FiveM store, on call so your server goes live and fills up.
            </p>
          </div>
        </section>

        {/* Concession, stated plainly and early */}
        <section className="px-4 md:px-8 pb-4">
          <div className="mx-auto max-w-2xl">
            <p className="rounded-xl border border-border bg-secondary p-4 md:p-5 text-sm md:text-base text-foreground leading-relaxed">
              <span className="font-semibold">Start on YouTube if</span> your
              budget is zero and your time is unlimited. It is genuinely great
              for a first look and one-off how-tos, and you should use it. This
              page is for when the free route stops moving your server forward.
            </p>
          </div>
        </section>

        {/* Objective facts table: quotable, no spin in either column */}
        <section className="px-4 md:px-8 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
              The facts at a glance
            </p>
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Objective comparison of YouTube tutorials and FiveM Coach by
                  Quasar
                </caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-4 md:p-5 text-left">
                      <span className="sr-only">Dimension</span>
                    </th>
                    <th
                      scope="col"
                      className="p-4 md:p-5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground"
                    >
                      YouTube
                    </th>
                    <th
                      scope="col"
                      className="p-4 md:p-5 text-left text-xs font-medium uppercase tracking-wider text-accent"
                    >
                      FiveM Coach by Quasar
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {FACT_ROWS.map((row) => (
                    <tr
                      key={row.label}
                      className="border-b border-border last:border-0"
                    >
                      <th
                        scope="row"
                        className="p-4 md:p-5 align-top text-left text-sm font-medium text-foreground"
                      >
                        {row.label}
                      </th>
                      <td className="p-4 md:p-5 align-top text-sm text-muted-foreground">
                        {row.youtube}
                      </td>
                      <td className="p-4 md:p-5 align-top text-sm text-foreground">
                        {row.coach}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Comparison Table (the distinct structure for this page) */}
        <section className="px-4 md:px-8 py-16 md:py-24 bg-secondary">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
              Side by side, framed around your server
            </p>

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="grid grid-cols-[1fr_1fr_1fr] border-b border-border">
                <div className="p-4 md:p-5" />
                <div className="p-4 md:p-5 border-l border-border">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    YouTube
                  </span>
                </div>
                <div className="p-4 md:p-5 border-l border-border">
                  <span className="text-xs font-medium uppercase tracking-wider text-accent">
                    FiveM Coach by Quasar
                  </span>
                </div>
              </div>

              {COMPARISON_ROWS.map((row, i) => (
                <div
                  key={row.label}
                  className={`grid grid-cols-[1fr_1fr_1fr] ${
                    i < COMPARISON_ROWS.length - 1
                      ? "border-b border-border"
                      : ""
                  }`}
                >
                  <div className="p-4 md:p-5">
                    <span className="text-sm font-medium text-foreground">
                      {row.label}
                    </span>
                  </div>
                  <div className="p-4 md:p-5 border-l border-border flex items-start gap-2">
                    <X
                      className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                      aria-hidden="true"
                    />
                    <span className="text-sm text-muted-foreground">
                      {row.youtube}
                    </span>
                  </div>
                  <div className="p-4 md:p-5 border-l border-border flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-foreground">
                      {row.quasar}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              Builder access is {BUILDER_MO_EUR}/mo on the yearly plan.
            </p>
          </div>
        </section>

        {/* Testimonial (kept: this page's signature social-proof block) */}
        <section className="px-4 md:px-8 py-16 md:py-24">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
              From an owner who stopped scrubbing tutorials
            </p>
            <blockquote className="rounded-xl border border-border bg-card p-5 md:p-6">
              <p className="text-sm text-muted-foreground leading-relaxed">
                &ldquo;Helped me super quickly. Simple, effective help, we need
                more professors like this.&rdquo;
              </p>
              <footer className="mt-4 flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15"
                  aria-hidden="true"
                >
                  <span className="text-xs font-semibold text-accent">CR</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Cryvie</p>
                  <p className="text-xs text-muted-foreground">
                    FiveM Server Owner
                  </p>
                </div>
              </footer>
            </blockquote>
          </div>
        </section>

        {/* Ship It Guarantee (kept) */}
        <section className="px-4 md:px-8 pb-16 md:pb-24">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-xl border border-success/30 bg-success/5 p-5 md:p-6 flex items-start gap-4">
              <ShieldCheck
                className="h-6 w-6 shrink-0 text-success mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Ship It Guarantee
                </p>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                  Do the work and we keep going with you until your server is
                  live and working. A video cannot promise that. We do.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ: visible mirror of the FAQPage JSON-LD above */}
        <section className="px-4 md:px-8 pb-16 md:pb-24">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
              Common questions
            </p>
            <div className="space-y-5">
              {FAQ.map((f) => (
                <div key={f.q}>
                  <h3 className="text-sm font-semibold text-foreground">{f.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {f.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-4 md:px-8 py-16 md:py-24 bg-secondary">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl md:text-4xl font-semibold font-display text-foreground tracking-tight">
              Stop scrubbing. Get your server live.
            </h2>
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Take the 60-second quiz and get a plan matched to your server.
            </p>
            <Link
              href={`${localePathPrefix(locale)}/#get-plan`}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
            >
              Get my plan
              <CtaIndicator />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

