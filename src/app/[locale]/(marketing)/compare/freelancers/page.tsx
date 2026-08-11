import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { buildFaqPage } from "@/lib/jsonld";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";
import { localePathPrefix } from "@/i18n/config";

export const dynamic = "force-static";
export const revalidate = 3600;

// Single-source price (same matrix /for/developers reads), EUR display. We do
// not quote freelancer rates: those are uncited market figures, so they are out.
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
    title: "FiveM Coach vs Hiring a Freelancer",
    description:
      "A freelancer builds to spec and leaves; the next change is another invoice. When a one-off build is right, and when owners need ongoing access instead.",
    alternates: pageAlternates(locale, "/compare/freelancers"),
    openGraph: {
      type: "article",
      url: localeUrl(locale, "/compare/freelancers"),
      title: "FiveM Coach vs Hiring a Freelancer",
      description:
        "When a bespoke one-off build is right, and when owners get further with ongoing access to the team behind the biggest FiveM store.",
      images: defaultOgImages("FiveM Coach vs Hiring a Freelancer"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// Freelancers' distinct structure: a timeline of what happens after handoff.
const AFTER_HANDOFF = [
  {
    stage: "Day one",
    body: "The build matches the spec and looks great. The freelancer moves on to the next client.",
  },
  {
    stage: "First change",
    body: "You want a new job, a new script, a small tweak. You cannot make it yourself, so it becomes another invoice or another wait.",
  },
  {
    stage: "First break",
    body: "Something conflicts after an update. You did not build it, so you cannot fix it, and the person who can may be booked or gone.",
  },
  {
    stage: "First player drop",
    body: "The server is live but empty. A spec build does not come with a plan to fill it and keep it full.",
  },
] as const;

// Objective facts table: factual dimensions only, both columns stated plainly.
// The freelancer's genuine advantage (cheaper for a single scoped build) is
// printed as-is. No market rates quoted, per the note above.
const FACT_ROWS = [
  {
    label: "Cost model",
    freelancer:
      "Pay per project; often the cheaper route for a single scoped build",
    coach:
      "Recurring membership; done-for-you Enterprise builds are separate one-time packages",
  },
  {
    label: "Format",
    freelancer: "Custom work built to your spec, then a handoff",
    coach:
      "Guides, playbooks, and direct answers so you can build and maintain it yourself",
  },
  {
    label: "Scope",
    freelancer: "Fixed to the spec; every change is a new quote",
    coach:
      "Ongoing; on Elite your roadmap is written within 48 hours of kickoff and refreshed quarterly",
  },
  {
    label: "Support window",
    freelancer: "Ends at delivery unless you book more work",
    coach:
      "Private ticket lane on Elite, answered in under 24 hours Monday to Friday",
  },
  {
    label: "Accountability",
    freelancer: "Runs to the contract; quality varies by hire",
    coach:
      "Ship It Guarantee: Elite backs your build with roadmap, reviews, and answers; Enterprise builds until the agreed server is delivered",
  },
  {
    label: "Community",
    freelancer: "Not included",
    coach: "Members-only community; monthly live sessions on Elite",
  },
] as const;

export default async function CompareFreelancersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Compare", path: "/compare" },
    { name: "Freelancers", path: "/compare/freelancers" },
  ]);
  const faqJsonLd = buildFaqPage([
    {
      q: "When should I just hire a freelancer instead?",
      a: "When you have a big, bespoke one-off build with a clear spec and a budget, a great freelancer is the right call. Hire them for that. FiveM Coach is for the part after delivery: maintaining, extending, and filling the server yourself, with the team behind the biggest FiveM store on call.",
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
          <span className="text-foreground">Freelancers</span>
        </nav>

        {/* Hero: owner outcome + the dependency problem */}
        <section className="px-4 pt-16 pb-8 md:pt-24 md:pb-12">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Freelancers vs advisory access
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
              They build to spec, then they leave
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              A freelancer delivers what the spec says and moves on. You are left
              with a server you cannot maintain, where every change is another
              invoice. FiveM Coach is ongoing access to the team behind the
              biggest FiveM store, so you can run and grow it yourself.
            </p>
          </div>
        </section>

        {/* Concession up front */}
        <section className="px-4 pb-6">
          <div className="mx-auto max-w-3xl">
            <p className="rounded-xl border border-border bg-secondary p-5 md:p-6 text-sm md:text-base text-foreground leading-relaxed">
              <span className="font-semibold">And to be fair:</span> for a big,
              bespoke one-off build with a clear spec and a budget, a great
              freelancer is the right call.{" "}
              <Link
                href={`${localePathPrefix(locale)}/hire-fivem-developer`}
                className="font-medium text-accent underline-offset-4 hover:underline"
              >
                Hire one for that
              </Link>
              . This page is about everything that comes after the handoff.
            </p>
          </div>
        </section>

        {/* Objective facts table: quotable, no spin in either column */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              A freelancer vs FiveM Coach at a glance
            </h2>
            <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Objective comparison of hiring a freelancer and FiveM Coach by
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
                      Freelancer
                    </th>
                    <th
                      scope="col"
                      className="p-4 text-left font-semibold text-foreground"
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
                        {row.freelancer}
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

        {/* Timeline (this page's distinct structure) */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              What the invoice does not cover
            </h2>
            <ol className="mt-6 flex flex-col gap-4">
              {AFTER_HANDOFF.map((step, i) => (
                <li
                  key={step.stage}
                  className="flex gap-4 rounded-xl border border-border bg-card p-5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {step.stage}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* What ongoing access changes */}
        <section className="bg-secondary px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              What ongoing access changes
            </h2>
            <ul className="mt-6 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">
                  You keep the ability, not just the files.
                </span>{" "}
                Playbooks and guides mean the next change is something you can
                make, not a wait for someone else.
              </li>
              <li>
                <span className="font-medium text-foreground">
                  The operators do not disappear.
                </span>{" "}
                Direct access to the team behind the biggest FiveM store,
                capped so seats stay responsive.
              </li>
              <li>
                <span className="font-medium text-foreground">
                  A plan to fill it.
                </span>{" "}
                Retention is the part a spec build skips and the part that
                decides whether the server survives.
              </li>
            </ul>
            <p className="mt-6 text-sm text-muted-foreground">
              Builder access is {BUILDER_MO_EUR}/mo on the yearly plan. For a
              bespoke build alongside it, the capped one-to-one lane exists too.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Want to own your server, not rent it?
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

