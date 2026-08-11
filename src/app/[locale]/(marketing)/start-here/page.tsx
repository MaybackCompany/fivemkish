import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Hammer, ListChecks, Stethoscope, ShieldCheck } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { ProofStatsBand } from "@/components/marketing/ProofStatsBand";
import { LOCALE_META } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates } from "@/lib/seo-meta";

// /start-here — beginner routing page. One question (how much help do you
// want), three paths, then the free first steps. De-orphans the funnel for
// cold visitors who land anywhere but the homepage.

export const dynamic = "force-static";
export const revalidate = 3600;

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "Start Here: Pick Your FiveM Path";
const DESCRIPTION =
  "New to FiveM Coach? Answer one question: how much help do you want. Learn it yourself, get guided, or build with the Quasar team.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/start-here"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/start-here"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

interface PathCard {
  icon: typeof BookOpen;
  title: string;
  plan: string;
  body: string;
  links: { label: string; href: string }[];
  featured?: boolean;
}

const PATHS: PathCard[] = [
  {
    icon: BookOpen,
    title: "Learn it yourself",
    plan: "Builder plan",
    body: "You do the work, we hand you the system: roadmaps, guides, and the order to build in. Best if you have more time than budget.",
    links: [
      { label: "Browse the Learn hub", href: "/learn" },
      { label: "See the Builder plan", href: "/#pricing" },
    ],
  },
  {
    icon: Compass,
    title: "Get guided",
    plan: "Elite plan · flagship",
    body: "You build, we steer: reviews of your actual project, strategy sessions, and answers when you are stuck. The fastest way for most people.",
    links: [
      { label: "Run the free Server Checkup", href: "/checkup" },
      { label: "See the Elite plan", href: "/#pricing" },
    ],
    featured: true,
  },
  {
    icon: Hammer,
    title: "Built with you",
    plan: "Enterprise dev hours",
    body: "The Quasar team builds alongside you on dedicated dev hours. For serious projects with budget and a deadline.",
    links: [
      { label: "Apply for Enterprise", href: "/apply" },
      { label: "Browse the Script Store", href: "/services" },
    ],
  },
];

const FREE_STEPS: { icon: typeof Stethoscope; label: string; description: string; href: string }[] = [
  { icon: ListChecks, label: "Launch Checklist", description: "The 14-day countdown to a clean launch.", href: "/launch-checklist" },
  { icon: Stethoscope, label: "Server Checkup", description: "6 questions, your stack scored and risks named.", href: "/checkup" },
  { icon: Compass, label: "Plan Finder", description: "A short quiz that points you at the right plan.", href: "/quiz" },
  { icon: BookOpen, label: "Learn hub", description: "7 pillar guides covering launch to monetization.", href: "/learn" },
];

export default async function StartHerePage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Start here", path: "/start-here" },
  ]);

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <main id="main-content" className="mx-auto max-w-5xl px-4 md:px-8">
        {/* Hero */}
        <section className="py-16 text-center md:py-24">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">Start here</p>
          <h1 className="mx-auto mt-3 max-w-2xl font-display text-4xl font-semibold leading-[1.1] text-foreground md:text-5xl">
            New here? Start with one question.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            How much help do you want? Everything we offer fits one of three paths. Pick yours and
            skip the guesswork.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={localizedPath(locale, "/quiz")}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-accent-hover"
            >
              Get my server plan
              <CtaIndicator />
            </Link>
            <Link
              href={localizedPath(locale, "/checkup")}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-6 py-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-secondary"
            >
              Run the free Server Checkup
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Free to start. No credit card needed.</p>
        </section>

        {/* Proof band — the team behind every path */}
        <ProofStatsBand lead="The track record behind the team building your server" />

        {/* Three paths */}
        <section className="pb-16">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PATHS.map((path) => (
              <div
                key={path.title}
                className={`relative flex flex-col rounded-2xl border bg-card p-6 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 ${
                  path.featured
                    ? "border-accent/60 ring-1 ring-accent/30 hover:border-accent"
                    : "border-border hover:border-accent/40"
                }`}
              >
                {path.featured ? (
                  <span className="absolute -top-2.5 left-6 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">
                    Most picked
                  </span>
                ) : null}
                <span className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
                  <path.icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <h2 className="font-display text-base font-semibold text-foreground">{path.title}</h2>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {path.plan}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{path.body}</p>
                <div className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
                  {path.links.map((link) => (
                    <Link
                      key={link.href}
                      href={localizedPath(locale, link.href)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors duration-150 hover:text-accent-hover"
                    >
                      {link.label}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Free first steps */}
        <section className="pb-16">
          <h2 className="text-center font-display text-2xl font-semibold text-foreground">
            Free first steps
          </h2>
          <p className="mx-auto mt-2 max-w-md text-center text-sm text-muted-foreground">
            Not ready to pick a plan? Start with the free tools. No account needed.
          </p>
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FREE_STEPS.map((step) => (
              <Link
                key={step.href}
                href={localizedPath(locale, step.href)}
                className="group rounded-2xl border border-border bg-card p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-accent/40"
              >
                <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
                  <step.icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-sm font-semibold text-foreground">{step.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.description}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Closing CTA band */}
        <section className="pb-20">
          <div className="rounded-2xl border border-accent/30 bg-accent/[0.06] p-8 text-center md:p-10">
            <ShieldCheck className="mx-auto mb-3 h-6 w-6 text-accent" strokeWidth={1.75} />
            <h2 className="font-display text-2xl font-semibold text-foreground">
              Still not sure which path is yours?
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Answer a few questions and we point you at the right plan, the same way we have for
              2,000+ servers.
            </p>
            <Link
              href={localizedPath(locale, "/quiz")}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-accent-hover"
            >
              Get my server plan
              <CtaIndicator />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

