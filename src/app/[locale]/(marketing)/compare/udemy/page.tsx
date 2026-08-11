import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { buildFaqPage } from "@/lib/jsonld";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";
import { localePathPrefix } from "@/i18n/config";

export const dynamic = "force-static";
export const revalidate = 3600;

// Prices derive from the single-source matrix (same source /for/developers
// uses) so this page never drifts from the pricing page. EUR display.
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
    title: "FiveM Coach vs a Udemy Course: What Gets You Live?",
    description:
      "A recorded Udemy course cannot fix your server at 2am. When a self-paced course is the right buy, and when owners get further with the Quasar team.",
    alternates: pageAlternates(locale, "/compare/udemy"),
    openGraph: {
      type: "article",
      url: localeUrl(locale, "/compare/udemy"),
      title: "FiveM Coach vs a Udemy Course",
      description:
        "When a self-paced course is the right buy, and when owners get further with direct access to the team behind the biggest FiveM store.",
      images: defaultOgImages("FiveM Coach vs a Udemy Course"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// A recorded course leaves the hard parts on the owner's plate. Prose, not a
// mail-merged feature grid, so the argument reads as an argument.
const LEFT_ON_YOUR_PLATE = [
  {
    title: "Your exact bug at 2am",
    body: "A lecture recorded last year does not know your framework, your resource conflict, or the error in your console right now. You pause, rewind, and still guess.",
  },
  {
    title: "The decisions a course cannot make for you",
    body: "Which framework, which hosting, what to launch with, when to open. A curriculum teaches syntax in a fixed order. It does not sit with your server and tell you what to do next.",
  },
  {
    title: "Keeping players once they arrive",
    body: "Getting a server online is the easy half. Filling it and keeping it full is the half a course never covers, because it ends when the last video does.",
  },
] as const;

// Objective facts table: factual dimensions only, both columns stated plainly.
// Udemy's genuine advantages (one-time price, keep it forever, instant start)
// are printed as-is.
const FACT_ROWS = [
  {
    label: "Cost model",
    udemy: "One-time purchase per course, often discounted, yours to keep",
    coach:
      "Recurring membership tiers (Builder, Elite); current prices on the pricing page",
  },
  {
    label: "Format",
    udemy: "Pre-recorded, self-paced video curriculum",
    coach:
      "Step-by-step guides and playbooks, plus direct answers about your server",
  },
  {
    label: "Getting started",
    udemy: "Instant access the moment you buy",
    coach:
      "Guides available immediately; on Elite, your roadmap is written within 48 hours of kickoff",
  },
  {
    label: "Support",
    udemy: "Per-course Q&A board; instructor replies vary",
    coach:
      "Private ticket lane on Elite, answered in under 24 hours Monday to Friday",
  },
  {
    label: "Updates",
    udemy: "Recorded once; refreshed at the instructor's discretion",
    coach: "Playbooks updated as FiveM and the frameworks change",
  },
  {
    label: "Accountability",
    udemy: "Ends when the last video ends",
    coach:
      "Ship It Guarantee: Elite backs your build with roadmap, reviews, and answers; Enterprise builds until the agreed server is delivered",
  },
  {
    label: "Community",
    udemy: "Per-course discussion threads",
    coach: "Members-only community; monthly live sessions on Elite",
  },
] as const;

export default async function CompareUdemyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Compare", path: "/compare" },
    { name: "Udemy", path: "/compare/udemy" },
  ]);

  const faqPage = buildFaqPage([
    {
      q: "When is a Udemy course the better choice?",
      a: "When you want a broad, self-paced curriculum you own forever, or you are learning to code as a hobby with no deadline. A course is cheaper up front and yours to keep. FiveM Coach is for owners who want a live server that fills up, with the operators on call when it does not go to plan.",
    },
  ]);
  const jsonLd = [faqPage, breadcrumb];

  return (
    <div className="min-h-screen">
      {jsonLd.map((s, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}

      <main id="main-content">
        {/* Visible breadcrumb: crawlable link back to the /compare hub (same
            pattern as compare/cfx-marketplace) */}
        <nav className="mx-auto max-w-3xl px-4 pt-8 text-sm text-muted-foreground">
          <Link href={`${localePathPrefix(locale)}/compare`} className="transition-colors hover:text-foreground">Compare</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">Udemy</span>
        </nav>

        {/* Hero: owner outcome first */}
        <section className="px-4 pt-16 pb-8 md:pt-24 md:pb-12">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Udemy vs advisory access
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
              A recorded course cannot fix your server at 2am
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              A Udemy course hands you videos. You still build the server alone,
              make every call alone, and troubleshoot alone. FiveM Coach is
              direct access to the team behind the biggest FiveM store, on call
              for your server so it goes live and fills up.
            </p>
          </div>
        </section>

        {/* Honest concession, placed early to earn trust before the pitch */}
        <section className="px-4 pb-4">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-xl border border-border bg-secondary p-5 md:p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Where Udemy genuinely wins
              </p>
              <p className="mt-2 text-sm leading-relaxed text-foreground md:text-base">
                Udemy is cheaper up front, and it is the better buy if you want a
                broad, self-paced curriculum you own forever, or you are learning
                to code as a hobby with no deadline. Buy the course. If instead
                you have a real server to get live and keep full, keep reading.
              </p>
            </div>
          </div>
        </section>

        {/* Objective facts table: quotable, no spin in either column */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Udemy vs FiveM Coach at a glance
            </h2>
            <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Objective comparison of a Udemy course and FiveM Coach by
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
                      Udemy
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
                        {row.udemy}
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

        {/* What a course leaves on your plate: prose, not a feature table */}
        <section className="px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              What a course leaves on your plate
            </h2>
            <div className="mt-6 flex flex-col gap-5">
              {LEFT_ON_YOUR_PLATE.map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-border bg-card p-5"
                >
                  <p className="text-sm font-semibold text-foreground">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* What access adds, tight and specific */}
        <section className="bg-secondary px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              What direct access adds
            </h2>
            <ul className="mt-6 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">
                  The operators, not a playback bar.
                </span>{" "}
                The people who run the store answer your exact question about
                your exact server.
              </li>
              <li>
                <span className="font-medium text-foreground">
                  Playbooks that stay current.
                </span>{" "}
                Guides and playbooks are one part of Builder, updated as FiveM
                and the frameworks change, not recorded once and left to rot.
              </li>
              <li>
                <span className="font-medium text-foreground">
                  Owned to the finish.
                </span>{" "}
                Ship It Guarantee: do the work and we keep going with you until
                your server is live.
              </li>
            </ul>
            <p className="mt-6 text-sm text-muted-foreground">
              Builder access is {BUILDER_MO_EUR}/mo on the yearly plan.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Not sure which fits your server?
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

