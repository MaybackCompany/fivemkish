import type { Metadata } from "next";
import Link from "next/link";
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
    title: "FiveM Coach vs Free Discord Help: Who Owns It?",
    description:
      "In a free Discord, maybe someone answers, the advice conflicts, and nobody owns whether your server ships. When that is fine, and when it is not.",
    alternates: pageAlternates(locale, "/compare/discord"),
    openGraph: {
      type: "article",
      url: localeUrl(locale, "/compare/discord"),
      title: "FiveM Coach vs Free Discord Help",
      description:
        "Free help means maybe someone answers and nobody owns the outcome. When owners need the team behind the biggest FiveM store on the hook instead.",
      images: defaultOgImages("FiveM Coach vs Free Discord Help"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// Discord's distinct structure: paired contrast blocks, not a feature table.
const CONTRASTS = [
  {
    theme: "When you ask",
    free: "You post in #help and wait. Maybe someone replies, maybe the thread scrolls away.",
    owned:
      "You ask the operators and get an answer, because answering your server is the job, not a favor.",
  },
  {
    theme: "When answers disagree",
    free: "Three people, three opinions, none responsible if their advice breaks your server.",
    owned:
      "One current playbook from the team that runs the biggest FiveM store, so you are not refereeing strangers.",
  },
  {
    theme: "When it has to actually ship",
    free: "Nobody is on the hook for whether your server goes live or stays full.",
    owned:
      "Ship It Guarantee: Elite guides every step; Enterprise delivers the agreed build.",
  },
] as const;

// Objective facts table: factual dimensions only, both columns stated plainly.
// Discord's genuine advantages (free, often fast, always on) are printed as-is.
const FACT_ROWS = [
  {
    label: "Cost model",
    discord: "Free",
    coach:
      "Paid membership tiers (Builder, Elite); current prices on the pricing page",
  },
  {
    label: "Format",
    discord: "Open chat; answers depend on who is online",
    coach:
      "Step-by-step guides and playbooks, plus direct answers about your server",
  },
  {
    label: "Response window",
    discord: "Often fast when the right person is around; nothing is guaranteed",
    coach: "Tickets answered in under 24 hours, Monday to Friday, on Elite",
  },
  {
    label: "Advice freshness",
    discord: "Varies by responder; no maintained playbook",
    coach: "One playbook set, updated as FiveM and the frameworks change",
  },
  {
    label: "Accountability",
    discord: "Nobody owns your outcome",
    coach:
      "Ship It Guarantee: Elite backs your build with roadmap, reviews, and answers; Enterprise builds until the agreed server is delivered",
  },
  {
    label: "Community",
    discord: "Large, open, always on, free to join",
    coach:
      "Smaller and members-only, with the operators in it; monthly live sessions on Elite",
  },
] as const;

export default async function CompareDiscordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Compare", path: "/compare" },
    { name: "Discord", path: "/compare/discord" },
  ]);
  const faqJsonLd = buildFaqPage([
    {
      q: "Is a free FiveM Discord ever enough on its own?",
      a: "Yes. A good Discord is free and genuinely fine for tiny questions and for community, as long as you do not need a guaranteed answer or anyone accountable for the result. FiveM Coach is for owners who want the operators behind the biggest FiveM store on the hook until the server is live and full.",
    },
  ]);

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <main id="main-content">
        {/* Visible breadcrumb: crawlable link back to the /compare hub (same
            pattern as compare/cfx-marketplace) */}
        <nav className="mx-auto max-w-3xl px-4 pt-8 text-sm text-muted-foreground">
          <Link href={`${localePathPrefix(locale)}/compare`} className="transition-colors hover:text-foreground">Compare</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">Discord</span>
        </nav>

        {/* Hero: owner outcome + the ownership problem */}
        <section className="px-4 pt-16 pb-8 md:pt-24 md:pb-12">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Free Discord vs advisory access
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
              Free help means nobody owns the outcome
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              In a free Discord, maybe someone answers, the advice conflicts,
              and no one is responsible for whether your server ships. FiveM
              Coach is direct access to the team behind the biggest FiveM store,
              on the hook until it goes live and fills up.
            </p>
          </div>
        </section>

        {/* Concession first, so the contrast that follows reads as fair */}
        <section className="px-4 pb-6">
          <div className="mx-auto max-w-3xl">
            <p className="rounded-xl border border-border bg-secondary p-5 md:p-6 text-sm md:text-base text-foreground leading-relaxed">
              <span className="font-semibold">To be clear:</span> a good Discord
              is free and fine for tiny questions and for community. If you do
              not need a guaranteed answer or anyone accountable for the result,
              stay there and save your money. This page is for when you do.
            </p>
          </div>
        </section>

        {/* Objective facts table: quotable, no spin in either column */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Free Discord vs FiveM Coach at a glance
            </h2>
            <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Objective comparison of free Discord help and FiveM Coach by
                  Quasar
                </caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-4 text-left">
                      <span className="sr-only">Dimension</span>
                    </th>
                    <th
                      scope="col"
                      className="p-4 text-left font-semibold text-foreground"
                    >
                      Free Discord
                    </th>
                    <th
                      scope="col"
                      className="p-4 text-left font-semibold text-accent"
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
                        className="p-4 align-top text-left font-medium text-foreground"
                      >
                        {row.label}
                      </th>
                      <td className="p-4 align-top text-muted-foreground">
                        {row.discord}
                      </td>
                      <td className="p-4 align-top text-foreground">
                        {row.coach}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Paired contrast blocks (this page's distinct structure) */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl flex flex-col gap-6">
            {CONTRASTS.map((c) => (
              <div key={c.theme}>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {c.theme}
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-border bg-card p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Free Discord
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {c.free}
                    </p>
                  </div>
                  <div className="rounded-xl border border-accent/40 bg-card p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-accent">
                      FiveM Coach by Quasar
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-foreground">
                      {c.owned}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              Builder access is {BUILDER_MO_EUR}/mo on the yearly plan.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-secondary px-4 py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Want someone on the hook for your server?
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Take the 60-second quiz and get a plan matched to where your
              server is right now. No credit card.
            </p>
            <Link
              href={`${localePathPrefix(locale)}/#get-plan`}
              className="mt-6 inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
            >
              Get my plan
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

