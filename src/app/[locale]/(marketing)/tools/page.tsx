import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, Calculator, Compass, ListChecks, Skull, Sparkles, Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { LOCALE_META } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { TESTIMONIALS as ALL_TESTIMONIALS } from "@/data/testimonials";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates } from "@/lib/seo-meta";

// /tools — hub index for the real free tools only. Each card answers: what
// it does, how long it takes, what you walk away with. No vaporware.
//
// 2026-07-11: reskinned to the /mistakes conversion pattern (colored eyebrow +
// icon, two-tone display headline, primary CTA, verifiable proof band,
// testimonials) so the free-funnel pages read as one designed system, and the
// 7 Deadly Mistakes diagnostic (a real free tool, previously orphaned) is now
// surfaced as the featured card.

export const dynamic = "force-static";
export const revalidate = 3600;

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "Free FiveM Tools & Server Calculators";
const DESCRIPTION =
  "Free tools for FiveM server owners and developers: the 7 Deadly Mistakes diagnostic, Server Checkup, Plan Finder, the 14-day Launch Checklist, and the server cost calculator.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/tools"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/tools"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

interface ToolCard {
  icon: LucideIcon;
  name: string;
  href: string;
  what: string;
  time: string;
  get: string;
  /** Featured card (the lead-magnet diagnostic) reads first, brand-accented. */
  featured?: boolean;
}

// Order = funnel priority: the diagnostic hook first, then routing, then the
// deeper self-serve tools. Each maps to a real, live, free page.
const TOOLS: ToolCard[] = [
  {
    icon: Skull,
    name: "7 Deadly Mistakes",
    href: "/mistakes",
    what: "A 2-minute diagnostic. Check which of the 7 mistakes that quietly kill FiveM servers apply to you, and get the exact fix for each.",
    time: "About 2 minutes",
    get: "Your flagged mistakes on the spot, plus the full fix report by email if you want it.",
    featured: true,
  },
  {
    icon: Stethoscope,
    name: "Server Checkup",
    href: "/checkup",
    what: "Answer 6 questions about your stack. We score it, flag conflicts, and name the single biggest thing holding your server back.",
    time: "About 3 minutes",
    get: "A 0 to 100 compatibility score, your top 3 risks, and your next best step.",
  },
  {
    icon: Compass,
    name: "Plan Finder",
    href: "/quiz",
    what: "A short quiz about your project, experience, and goals. It routes you to the path that actually fits: Builder, Elite, or Enterprise.",
    time: "About 2 minutes",
    get: "A plan recommendation with the reasoning behind it. No email required to see it.",
  },
  {
    icon: ListChecks,
    name: "Launch Checklist",
    href: "/launch-checklist",
    what: "The 14-day countdown we use for real launches: infrastructure freeze, content freeze, load test, staff dry run, hotfix window.",
    time: "5 minute read",
    get: "The full checklist on the page, plus a printable version by email if you want it.",
  },
  {
    icon: Calculator,
    name: "FiveM server cost calculator",
    href: "/fivem-server-cost",
    what: "Add up hosting, scripts, map, and launch costs to see what your server will really cost before you spend.",
    time: "About 2 minutes",
    get: "Your real launch number, itemized, so you budget once instead of paying twice.",
  },
];

// Verifiable proof (mirrors /mistakes — same real, defensible figures).
const PROOF = [
  { value: "60,000+", label: "scripts sold" },
  { value: "6", label: "Tebex Legends Awards" },
  { value: "2,000+", label: "servers launched" },
];

// Real testimonials, same source of truth as the landing page and /mistakes,
// picked by name so a data reorder can't break them.
const TESTIMONIAL_PICKS = ["Cryvie", "Grady", "Nillie"];

function Stars() {
  return (
    <span className="flex gap-0.5" role="img" aria-label="Rated 5 out of 5">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width={13} height={13} viewBox="0 0 24 24" fill="var(--star)" aria-hidden>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </span>
  );
}

export default async function ToolsHubPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const testimonials = TESTIMONIAL_PICKS.map((n) =>
    ALL_TESTIMONIALS.find((t) => t.name === n),
  ).filter((t): t is NonNullable<typeof t> => Boolean(t));

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    description: DESCRIPTION,
    itemListElement: TOOLS.map((tool, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: tool.name,
      url: localeUrl(locale, tool.href),
    })),
  };

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Tools", path: "/tools" },
  ]);

  return (
    <div className="min-h-screen">
      {[itemList, breadcrumb].map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main id="main-content" className="mx-auto max-w-4xl px-4 md:px-8">
        {/* Hero — /mistakes pattern: colored eyebrow + icon, two-tone display
            headline, one primary CTA, verifiable proof band. */}
        <section className="pt-16 pb-10 md:pt-24 md:pb-14 text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
            Free tools
          </p>
          <h1 className="mt-3 font-display text-3xl md:text-[2.6rem] font-semibold leading-[1.12] text-foreground max-w-2xl mx-auto">
            Free tools that tell you the truth about your server.
            <span className="text-accent"> No sales call attached.</span>
          </h1>
          <p className="mt-5 text-sm md:text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Four tools, all free, all usable right now. Start with the 2-minute diagnostic, or jump
            straight to the one you need. Each ends with a concrete answer.
          </p>
          <Link
            href={localizedPath(locale, "/mistakes")}
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
          >
            Diagnose my server
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-3 text-xs text-muted-foreground">
            No email required to start. Takes 2 minutes.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {PROOF.map((p) => (
              <div key={p.label} className="text-center">
                <div className="font-display text-xl font-semibold text-foreground">{p.value}</div>
                <div className="text-xs text-muted-foreground">{p.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Tool cards — featured diagnostic reads first (brand ring + tag,
            full-width on desktop), the rest in a 2-col grid. */}
        <section className="pb-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={localizedPath(locale, tool.href)}
                className={
                  "group relative flex flex-col rounded-2xl border bg-card p-6 transition-[border-color,background-color,transform] duration-150 hover:bg-secondary active:scale-[0.995] " +
                  (tool.featured
                    ? "border-accent/45 hover:border-accent/70 md:col-span-2"
                    : "border-border hover:border-accent/40")
                }
              >
                <div className="flex items-center justify-between">
                  <span
                    className={
                      "inline-grid place-items-center rounded-xl h-10 w-10 " +
                      (tool.featured ? "bg-accent/12 text-accent" : "bg-secondary text-accent")
                    }
                  >
                    <tool.icon className="h-5 w-5" strokeWidth={1.5} />
                  </span>
                  <div className="flex items-center gap-2">
                    {tool.featured && (
                      <span className="rounded-full bg-accent/12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-accent">
                        Start here
                      </span>
                    )}
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {tool.time}
                    </span>
                  </div>
                </div>
                <h2 className="mt-4 text-lg font-semibold font-display text-foreground">{tool.name}</h2>
                <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">{tool.what}</p>
                <div className="mt-4 pt-3 border-t border-border">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    What you get
                  </p>
                  <p className="mt-1 text-[13px] text-muted-foreground leading-relaxed">{tool.get}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent">
                  Open the tool
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Prefer to learn the fundamentals first? Start with the{" "}
            <Link href={localizedPath(locale, "/learn")} className="font-medium text-accent hover:underline">
              in-depth pillar guides
            </Link>{" "}
            or the{" "}
            <Link href={localizedPath(locale, "/school")} className="font-medium text-accent hover:underline">
              free school lessons
            </Link>
            .
          </p>
        </section>

        {/* Social proof — same source + treatment as /mistakes. */}
        <section className="pb-14">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure
                key={t.name}
                className="flex flex-col rounded-2xl border border-border bg-card p-5"
              >
                <Stars />
                <blockquote className="mt-3 text-[13px] italic leading-relaxed text-muted-foreground">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-4 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={t.avatar}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-foreground">{t.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Next step */}
        <section className="pb-20 text-center">
          <div className="rounded-2xl border border-border bg-secondary/50 p-6">
            <h2 className="text-base font-semibold font-display text-foreground">
              Want the Quasar team to look at your server instead?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              The free tools are self-serve. For an expert review of your actual stack, start with
              the Server Audit.
            </p>
            <Link
              href={localizedPath(locale, "/audit")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-colors duration-150 hover:bg-accent-hover"
            >
              See audit options
              <CtaIndicator />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

