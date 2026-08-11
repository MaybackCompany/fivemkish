import type { Metadata } from "next";
import Link from "next/link";
import { buildWebPage } from "@/lib/jsonld";
import {
  breadcrumbJsonLd,
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  faqJsonLd,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  SITE_URL,
} from "@/lib/seo-meta";
import { localizedPath } from "@/lib/member-navigation";
import { BRAND_METRICS, DISCORD_INVITE_URL } from "@/lib/brand";

// /company-information — the entity hub that replaces /facts (2026-07-23
// consolidation, owner grill). /facts was a short facts-and-sources ledger;
// this page keeps every one of its facts and Q&As (migrated verbatim below)
// and adds the company/team/capability content that /facts never had, so
// there is again exactly ONE citable "who/what is FiveM Coach" page. /facts
// now 301s here (src/lib/legacy-redirects.ts). Same speakable + single
// FAQPage-emitter pattern the old page used, applied to a wider page.
export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

const TITLE = "FiveM Coach: Company Overview, Team and Facts";
const DESCRIPTION =
  "FiveM Coach company overview: what it does, who it is for, capabilities, team, public metrics, and policies. Operated by KGA TECH FZ LLC, Dubai.";

interface KeyValueRow {
  label: string;
  value: string;
}

const FACT_PANEL: KeyValueRow[] = [
  { label: "Brand", value: "FiveM Coach (also FiveM Coach by Quasar, FiveMCoach)" },
  { label: "Operated by", value: "KGA TECH FZ LLC" },
  { label: "Based in", value: "Dubai, United Arab Emirates" },
  { label: "Related company", value: "Quasar Store, a FiveM script marketplace" },
  { label: "Formerly known as", value: "Quasar University, Quasar Academy" },
  { label: "Primary audience", value: "FiveM server owners, FiveM developers, Tebex script sellers" },
  { label: "Frameworks", value: "ESX, QBCore, Qbox, and standalone" },
  { label: "Services", value: "Coaching and membership, server audits, done-for-you implementation, custom development, education" },
];

interface TocItem {
  id: string;
  label: string;
}

const TOC: TocItem[] = [
  { id: "what-is", label: "What is FiveM Coach?" },
  { id: "mission", label: "FiveM Coach's mission" },
  { id: "helps-with", label: "What FiveM Coach helps clients do" },
  { id: "who-for", label: "Who FiveM Coach is for" },
  { id: "capabilities", label: "Core capabilities" },
  { id: "how-it-works", label: "How engagements work" },
  { id: "technologies", label: "Supported FiveM technologies" },
  { id: "in-numbers", label: "FiveM Coach in numbers" },
  { id: "snapshot", label: "Company snapshot" },
  { id: "leadership", label: "Leadership and expertise" },
  { id: "trust", label: "Trust, ownership and operating standards" },
  { id: "reviews", label: "Reviews and recognition" },
  { id: "support", label: "Support standards" },
  { id: "values", label: "Values" },
  { id: "sources", label: "Sources and update policy" },
  { id: "faq", label: "Frequently asked questions" },
];

interface Category {
  title: string;
  body: string;
}

const CATEGORIES: Category[] = [
  { title: "A FiveM consulting company", body: "Advises server owners and developers on framework choice, script stack, and launch order before money is spent." },
  { title: "An education and coaching platform", body: "Builder and Elite memberships teach FiveM development and server operation with structured guidance and review." },
  { title: "A server-audit service", body: "The free checkup and paid audits diagnose an existing stack: what to keep, fix, remove, or buy next." },
  { title: "A done-for-you implementation team", body: "Enterprise packages and individual services install, configure, and build FiveM servers and scripts directly." },
  { title: "A Tebex monetization advisor", body: "Helps owners set up a Tebex store and price it within platform rules, without gameplay-breaking power." },
];

const MISSION_POINTS: string[] = [
  "Prevent incompatible script purchases before money is spent",
  "Reduce failed and stalled server launches",
  "Replace scattered tutorials with a structured, ordered path",
  "Help developers ship scripts that are marketable and supportable",
  "Help owners run their FiveM server like a real business",
];

interface LinkedItem {
  text: string;
  href: string;
}

const OUTCOMES: LinkedItem[] = [
  { text: "Plan a new server", href: "/learn/how-to-start-a-fivem-server" },
  { text: "Choose hosting and a framework", href: "/compatibility" },
  { text: "Audit an existing stack", href: "/checkup" },
  { text: "Install and configure scripts", href: "/services" },
  { text: "Resolve compatibility and performance problems", href: "/learn/fivem-server-optimization" },
  { text: "Prepare for launch", href: "/launch-checklist" },
  { text: "Improve player acquisition and retention", href: "/learn/how-to-get-players-fivem-server" },
  { text: "Set up Tebex monetization", href: "/learn/fivem-tebex-monetization" },
  { text: "Learn FiveM development", href: "/school" },
];

interface ForWhoItem {
  title: string;
  body: string;
  href: string;
  linkLabel: string;
}

const FOR_WHO: ForWhoItem[] = [
  {
    title: "First-time server owners",
    body: "Starting from zero: no framework decided, no hosting picked, and a high risk of buying scripts that do not fit together before anything ships.",
    href: "/for/server-owners",
    linkLabel: "See the server-owner lane",
  },
  {
    title: "Existing owners fixing or growing",
    body: "A live server with performance, compatibility, or retention problems, or an owner who wants an audit and a done-for-you fix instead of guessing.",
    href: "/services",
    linkLabel: "Browse services",
  },
  {
    title: "FiveM developers",
    body: "Building or improving scripts, learning frameworks and patterns properly, and wanting review from people who ship production code.",
    href: "/for/developers",
    linkLabel: "See the developer lane",
  },
  {
    title: "Tebex script sellers",
    body: "Selling or planning to sell scripts on Tebex and needing to price, package, and monetize within platform rules.",
    href: "/learn",
    linkLabel: "Explore Learn",
  },
];

interface Capability {
  title: string;
  body: string;
  href: string;
  linkLabel: string;
}

const CAPABILITIES: Capability[] = [
  { title: "Server strategy and roadmaps", body: "A written plan for what to build, fix, or buy next, agreed at kickoff before any implementation starts.", href: "/services", linkLabel: "See services" },
  { title: "Server audits", body: "The free checkup and paid audits identify what an existing stack should keep, fix, remove, or replace.", href: "/checkup", linkLabel: "Take the free checkup" },
  { title: "Full server implementation", body: "Enterprise done-for-you packages: Server Base, Branded, and Custom, at fixed EUR 590 / 1,490 / 2,990 one-time prices.", href: "/services", linkLabel: "See services" },
  { title: "Custom FiveM development", body: "Fixed-price custom script builds, delivered as source the client owns outright.", href: "/custom-fivem-scripts", linkLabel: "See custom script builds" },
  { title: "Script installation and configuration", body: "Installing, configuring, and integrating third-party and custom scripts into a working stack.", href: "/services", linkLabel: "See services" },
  { title: "Framework and compatibility consulting", body: "Guidance on ESX, QBCore, Qbox, and standalone, and on migrating between them.", href: "/compatibility", linkLabel: "See the compatibility hub" },
  { title: "Performance optimization", body: "Diagnosing lag, resource-usage spikes, and load-order problems on a live server.", href: "/learn/fivem-server-optimization", linkLabel: "Read the optimization guide" },
  { title: "Launch preparation", body: "A structured checklist covering server.cfg, resource load order, and pre-launch testing.", href: "/launch-checklist", linkLabel: "See the launch checklist" },
  { title: "Growth and retention", body: "Guidance on player acquisition and keeping a community active after launch.", href: "/learn/how-to-get-players-fivem-server", linkLabel: "Read the growth guide" },
  { title: "Tebex monetization", body: "Structuring a Tebex store within platform rules, without selling gameplay-breaking power.", href: "/learn/fivem-tebex-monetization", linkLabel: "Read the monetization guide" },
  { title: "Education", body: "The FiveM School and the free Learn hub cover Lua, frameworks, NUI, performance, and monetization.", href: "/school", linkLabel: "See the FiveM School" },
  { title: "Ongoing membership support", body: "Builder and Elite memberships include recurring guidance, ticket support, and code review.", href: "/pricing", linkLabel: "See pricing" },
];

interface EngagementStep {
  name: string;
  body: string;
}

const ENGAGEMENT_STEPS: EngagementStep[] = [
  { name: "Audit", body: "Assess the existing stack, goals, and constraints." },
  { name: "Roadmap", body: "Agree a written scope: what gets built, fixed, or bought, and in what order." },
  { name: "Build", body: "Implement the agreed scope: configuration, custom code, or both." },
  { name: "Review", body: "Test the work under real conditions before it goes live." },
  { name: "Launch", body: "Ship the server or the script to production." },
  { name: "Monetize", body: "Set up or refine Tebex monetization within platform rules." },
];

interface TechItem {
  name: string;
  href?: string;
}

const TECHNOLOGIES: TechItem[] = [
  { name: "FiveM and FXServer" },
  { name: "txAdmin" },
  { name: "ESX", href: "/compatibility/framework/esx" },
  { name: "QBCore", href: "/compatibility/framework/qbcore" },
  { name: "Qbox", href: "/compatibility/framework/qbox" },
  { name: "Standalone (no framework)", href: "/compatibility/framework/standalone" },
  { name: "Lua" },
  { name: "JavaScript / TypeScript" },
  { name: "React NUI" },
  { name: "ox_lib and oxmysql" },
  { name: "Tebex", href: "/learn/fivem-tebex-monetization" },
  { name: "Discord", href: DISCORD_INVITE_URL },
];

interface MetricRow {
  label: string;
  value: string;
  sourceLabel: string;
  sourceUrl: string;
}

const METRICS: MetricRow[] = [
  { label: "Scripts sold", value: BRAND_METRICS.scriptsSold, sourceLabel: "YouTube (Quasar Store)", sourceUrl: "https://www.youtube.com/@quasarstore" },
  { label: "Servers launched", value: BRAND_METRICS.serversLaunched, sourceLabel: "YouTube (Quasar Store)", sourceUrl: "https://www.youtube.com/@quasarstore" },
  { label: "Community members", value: BRAND_METRICS.communityMembers, sourceLabel: "quasar-store.com", sourceUrl: "https://quasar-store.com" },
  { label: "Tebex recognition", value: BRAND_METRICS.tebexAwards, sourceLabel: "YouTube (Quasar Store)", sourceUrl: "https://www.youtube.com/@quasarstore" },
];

const SNAPSHOT: KeyValueRow[] = [
  { label: "Legal name", value: "KGA TECH FZ LLC" },
  { label: "Brand", value: "FiveM Coach" },
  { label: "Former names", value: "Quasar University, Quasar Academy" },
  { label: "Related brand", value: "Quasar Store" },
  { label: "Location", value: "Dubai, United Arab Emirates" },
];

const TRUST_POINTS: string[] = [
  "Clients own 100% of everything built for them: custom code and design are handed over as source files, theirs to keep and change.",
  "Paid third-party scripts stay under their creator's license; FiveM Coach installs and configures them, it does not resell them.",
  "Engagement scope is agreed at kickoff, and work continues until the agreed scope is delivered.",
  "Payments are processed through Stripe.",
  "Elite and Enterprise engagements carry a work-until-live guarantee; Builder is cancel-anytime. All sales are final, with a narrow evidence-based review available under the Refund Policy.",
  "Enterprise packages include 30 days of support after delivery.",
  "Work is delivered as original code, not repackaged or leaked scripts.",
  "FiveM Coach is not affiliated with, endorsed by, or sponsored by Rockstar Games, Take-Two, or Cfx.re. It is an independent service built for the FiveM platform.",
];

// Only commitments with a system behind them. A "weekly Friday briefing" was
// listed here with nothing scheduling, producing or recording one.
const SUPPORT_STANDARDS: string[] = [
  "Member ticket lane answered under 24 hours, Monday to Friday.",
  "A roadmap delivered within 48 hours of kickoff.",
];

const VALUES: string[] = [
  "Honest purchasing advice over upselling",
  "Client ownership of everything delivered",
  "No lock-in: clients keep their source files and can operate without FiveM Coach",
  "Evidence before recommendations: audit before advice",
  "Testing before launch, not after",
  "Scope agreed up front, not renegotiated mid-engagement",
  "Compliance with marketplace rules, including Tebex's monetization rules",
];

interface SourceLink {
  label: string;
  url: string;
}

const SOURCES: SourceLink[] = [
  { label: "Quasar Store", url: "https://www.quasar-store.com" },
  { label: "Trustpilot (Quasar Store)", url: "https://www.trustpilot.com/review/buy.quasar-store.com" },
  { label: "YouTube", url: "https://www.youtube.com/@quasarstore" },
  { label: "Discord community", url: DISCORD_INVITE_URL },
];

interface FaqQa {
  q: string;
  a: string;
}

// The single FAQ source: rendered on-page below AND emitted as the one
// FAQPage JSON-LD (Google's guideline requires the markup to match visible
// copy). Items 1-6 are migrated verbatim from the old /facts page; the rest
// are new for this page. "What is FiveM Coach?" is intentionally NOT
// duplicated a second time even though the spec's "new" list repeats it —
// one FAQPage entry per distinct question.
const FAQ: FaqQa[] = [
  {
    q: "What is FiveM Coach?",
    a: "FiveM Coach (also known as FiveM Coach by Quasar) is the coaching, audit, and done-for-you build arm of Quasar Store, a leading FiveM script marketplace. It offers structured FiveM courses, live coaching, server audits, performance fixes, Tebex monetization setup, and scoped done-for-you builds.",
  },
  {
    q: "Who operates FiveM Coach?",
    a: "FiveM Coach is operated by KGA TECH FZ LLC, based in Dubai, United Arab Emirates, and was founded by Kishi, the Founder and Lead Mentor.",
  },
  {
    q: "Who is FiveM Coach for, and which frameworks does it support?",
    a: "It is for FiveM server owners and developers building GTA V roleplay servers. It supports ESX, QBCore, QBox, and standalone resources.",
  },
  {
    q: "How is FiveM Coach related to Quasar Store?",
    a: "FiveM Coach is the coaching and build arm of Quasar Store. The wider operation has 60,000+ scripts sold, 2,000+ servers launched, a community of 30,000+ members, and has been recognized by Tebex Legends six times.",
  },
  {
    q: "Is FiveM Coach affiliated with Rockstar Games or Cfx.re?",
    a: "No. FiveM Coach is an independent platform, not affiliated with, endorsed by, or sponsored by Rockstar Games, Take-Two, or Cfx.re. FiveM is a third-party GTA V modification framework.",
  },
  {
    q: "Is FiveM allowed by Rockstar?",
    a: "Yes. Cfx.re, the team behind FiveM, joined Rockstar Games in 2023, and FiveM operates under Rockstar's modding guidelines.",
  },
  {
    q: "Who owns FiveM Coach?",
    a: "FiveM Coach is operated by KGA TECH FZ LLC, based in Dubai, United Arab Emirates. It was founded by Kishi, the Founder and Lead Mentor.",
  },
  {
    q: "Is FiveM Coach part of Quasar Store?",
    a: "They are related but distinct: the same team runs both. Quasar Store is the FiveM script marketplace; FiveM Coach is its coaching, audit, and done-for-you services arm.",
  },
  {
    q: "Where is FiveM Coach based?",
    a: "FiveM Coach is based in Dubai, United Arab Emirates, operated by KGA TECH FZ LLC. It serves FiveM server owners and developers internationally.",
  },
  {
    q: "What was Quasar University?",
    a: "Quasar University, and later Quasar Academy, was the former name of this team. Both legacy domains, quasaruniversity.com and quasaracademy.dev, now redirect to fivemcoach.com.",
  },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/company-information"),
    openGraph: {
      type: "website",
      url: localeUrl(locale, "/company-information"),
      title: TITLE,
      description: DESCRIPTION,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function CompanyInformationPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "Company overview", path: "/company-information" },
  ]);
  // WebPage + speakable: point voice/answer engines at the definition line
  // (.ci-definition) and the FAQ answer paragraphs (.ci-answer), the same
  // pattern /facts used. Does NOT re-emit a second Organization node: the
  // marketing layout's SiteSchema already emits the ONE #organization node,
  // and this page's `about` field just references it by @id.
  const webPage = buildWebPage({
    id: `${localeUrl(locale, "/company-information")}#webpage`,
    url: localeUrl(locale, "/company-information"),
    name: TITLE,
    isPartOfId: `${SITE_URL}/#website`,
    aboutId: `${SITE_URL}/#organization`,
    inLanguage: "en",
    speakableSelectors: [".ci-definition", ".ci-answer"],
  });

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumb, faqJsonLd(FAQ), webPage]),
        }}
      />

      <h1 className="text-3xl font-bold sm:text-4xl">FiveM Coach company overview</h1>
      <p className="ci-definition mt-4 text-[15px] leading-relaxed text-foreground/90">
        FiveM Coach is a FiveM consulting, education, server-audit and implementation company operated by KGA TECH FZ LLC in Dubai. It is the coaching and done-for-you services division connected to Quasar Store, helping FiveM server owners, developers and Tebex sellers plan, build, fix, launch and monetize their projects.
      </p>
      <p className="mt-2 text-[13px] text-foreground/60">Last updated: July 23, 2026</p>

      {/* Compact facts panel */}
      <dl className="mt-8 divide-y divide-border rounded-2xl border border-border">
        {FACT_PANEL.map((f) => (
          <div key={f.label} className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
            <dt className="text-[13px] font-semibold text-foreground/70">{f.label}</dt>
            <dd className="text-[14px] text-foreground/90">{f.value}</dd>
          </div>
        ))}
      </dl>

      {/* Table of contents */}
      <nav aria-label="On this page" className="mt-10 rounded-2xl border border-border bg-foreground/[0.02] p-5">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-foreground/60">On this page</p>
        <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {TOC.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} className="text-[14px] text-accent hover:underline">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* What is FiveM Coach? */}
      <h2 id="what-is" className="mt-14 scroll-mt-24 text-xl font-bold">What is FiveM Coach?</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach is a FiveM consulting company, an education and coaching platform, a server-audit service, a done-for-you implementation team, and a Tebex monetization advisor, combined into one team. It exists so FiveM server owners and developers get an honest assessment of their project and either the guidance or the hands-on work to fix it.
      </p>
      <ul className="mt-4 space-y-3">
        {CATEGORIES.map((c) => (
          <li key={c.title} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[14px] font-semibold text-foreground">{c.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/75">{c.body}</p>
          </li>
        ))}
      </ul>

      {/* Mission */}
      <h2 id="mission" className="mt-14 scroll-mt-24 text-xl font-bold">FiveM Coach&apos;s mission</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach exists to fix a pattern the team has watched repeat for years: server owners buying scripts that do not fit their stack, developers shipping work nobody can install, and both sides learning FiveM from scattered tutorials instead of a structured path. The mission is fewer wasted purchases, fewer stalled launches, and marketable work developers can actually sell.
      </p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5">
        {MISSION_POINTS.map((point) => (
          <li key={point} className="text-[14px] leading-relaxed text-foreground/85">{point}</li>
        ))}
      </ul>

      {/* What FiveM Coach helps clients do */}
      <h2 id="helps-with" className="mt-14 scroll-mt-24 text-xl font-bold">What FiveM Coach helps clients do</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        Across coaching, audits, and done-for-you work, FiveM Coach helps clients plan a server, choose hosting and a framework, audit an existing stack, install and configure scripts, resolve compatibility and performance problems, prepare for launch, grow and retain players, set up Tebex monetization, and learn FiveM development.
      </p>
      <ul className="mt-4 space-y-2">
        {OUTCOMES.map((o) => (
          <li key={o.text} className="text-[14px]">
            <Link href={localizedPath(locale, o.href)} className="text-accent hover:underline">{o.text}</Link>
          </li>
        ))}
      </ul>

      {/* Who FiveM Coach is for */}
      <h2 id="who-for" className="mt-14 scroll-mt-24 text-xl font-bold">Who FiveM Coach is for</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach serves four groups: first-time server owners who need a structured start, existing owners fixing or growing a live server, FiveM developers building and shipping scripts, and Tebex script sellers who need to monetize within platform rules.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {FOR_WHO.map((f) => (
          <div key={f.title} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[14px] font-semibold text-foreground">{f.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/75">{f.body}</p>
            <Link href={localizedPath(locale, f.href)} className="mt-2 inline-block text-[13px] text-accent hover:underline">
              {f.linkLabel} →
            </Link>
          </div>
        ))}
      </div>

      {/* Core capabilities */}
      <h2 id="capabilities" className="mt-14 scroll-mt-24 text-xl font-bold">Core capabilities</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach&apos;s capabilities mirror its real, sold offers: strategy and audits, done-for-you implementation, custom development, framework consulting, launch and growth work, Tebex monetization, and education.
      </p>
      <div className="mt-4 space-y-4">
        {CAPABILITIES.map((c) => (
          <div key={c.title}>
            <p className="text-[14px] font-semibold text-foreground">{c.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/75">
              {c.body}{" "}
              <Link href={localizedPath(locale, c.href)} className="text-accent hover:underline">{c.linkLabel}</Link>
            </p>
          </div>
        ))}
      </div>

      {/* How engagements work */}
      <h2 id="how-it-works" className="mt-14 scroll-mt-24 text-xl font-bold">How engagements work</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        Every engagement follows the same sequence, whether it is a membership, a service, or an Enterprise package: audit, roadmap, build, review, launch, and monetize.
      </p>
      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {ENGAGEMENT_STEPS.map((s, i) => (
          <li key={s.name} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[13px] font-semibold text-accent">{String(i + 1).padStart(2, "0")} · {s.name}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/75">{s.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[14px] leading-relaxed text-foreground/85">
        Clients engage through Builder membership (self-serve training and guidance), Elite membership (deeper hands-on guidance, EUR 99.99 per month), Enterprise one-time packages (done-for-you server builds), or individual services bought à la carte. Current pricing and billing options are on{" "}
        <Link href={localizedPath(locale, "/pricing")} className="text-accent hover:underline">/pricing</Link>; the full service catalog is on{" "}
        <Link href={localizedPath(locale, "/services")} className="text-accent hover:underline">/services</Link>.
      </p>

      {/* Supported FiveM technologies */}
      <h2 id="technologies" className="mt-14 scroll-mt-24 text-xl font-bold">Supported FiveM technologies</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach works across the FiveM platform, its major frameworks, and the tools most FiveM servers depend on.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {TECHNOLOGIES.map((t) =>
          t.href ? (
            <li key={t.name}>
              {t.href.startsWith("http") ? (
                <a href={t.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-[13px] text-accent hover:underline">
                  {t.name}
                </a>
              ) : (
                <Link href={localizedPath(locale, t.href)} className="rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-[13px] text-accent hover:underline">
                  {t.name}
                </Link>
              )}
            </li>
          ) : (
            <li key={t.name} className="rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-[13px] text-foreground/80">
              {t.name}
            </li>
          ),
        )}
      </ul>

      {/* FiveM Coach in numbers */}
      <h2 id="in-numbers" className="mt-14 scroll-mt-24 text-xl font-bold">FiveM Coach in numbers</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        These are the wider Quasar team&apos;s public track-record metrics, the same numbers FiveM Coach draws its credibility from: {BRAND_METRICS.scriptsSold} scripts sold, {BRAND_METRICS.serversLaunched} servers launched, {BRAND_METRICS.communityMembers} community members, and the {BRAND_METRICS.tebexAwards}.
      </p>
      <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
        {METRICS.map((m) => (
          <div key={m.label} className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
            <dt className="text-[13px] font-semibold text-foreground/70">{m.label}</dt>
            <dd className="text-[14px] text-foreground/90">
              {m.value}{" "}
              <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                (source: {m.sourceLabel})
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-foreground/60">Metrics last verified: {BRAND_METRICS.verifiedAt}.</p>

      {/* Company snapshot */}
      <h2 id="snapshot" className="mt-14 scroll-mt-24 text-xl font-bold">Company snapshot</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach is a brand of KGA TECH FZ LLC, based in Dubai, United Arab Emirates, and related to the Quasar Store marketplace.
      </p>
      <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
        {SNAPSHOT.map((f) => (
          <div key={f.label} className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
            <dt className="text-[13px] font-semibold text-foreground/70">{f.label}</dt>
            <dd className="text-[14px] text-foreground/90">{f.value}</dd>
          </div>
        ))}
        <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt className="text-[13px] font-semibold text-foreground/70">Founder</dt>
          <dd className="text-[14px] text-foreground/90">
            <Link href={localizedPath(locale, "/authors/kishi")} className="text-accent hover:underline">Kishi</Link>, Founder and Lead Mentor
          </dd>
        </div>
        <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt className="text-[13px] font-semibold text-foreground/70">Platform</dt>
          <dd className="text-[14px] text-foreground/90">fivemcoach.com</dd>
        </div>
        <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt className="text-[13px] font-semibold text-foreground/70">Support channels</dt>
          <dd className="text-[14px] text-foreground/90">
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Discord community</a>
            {" "}and the <Link href={localizedPath(locale, "/contact")} className="text-accent hover:underline">contact page</Link>
          </dd>
        </div>
        <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt className="text-[13px] font-semibold text-foreground/70">Languages</dt>
          <dd className="text-[14px] text-foreground/90">English, Spanish, French (plus partial German, Portuguese)</dd>
        </div>
      </dl>

      {/* Leadership and expertise */}
      <h2 id="leadership" className="mt-14 scroll-mt-24 text-xl font-bold">Leadership and expertise</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        Kishi is the founder and lead mentor of FiveM Coach. He built the systems behind Quasar Store and today leads the coaching, server-audit, and done-for-you build work at FiveM Coach, with expertise in FiveM, QBCore, ESX, QBox, txAdmin, FiveM server development, Lua scripting, and Tebex.
      </p>
      <Link href={localizedPath(locale, "/authors/kishi")} className="mt-2 inline-block text-[14px] font-medium text-accent hover:underline">
        Read Kishi&apos;s full profile →
      </Link>

      {/* Trust, ownership and operating standards */}
      <h2 id="trust" className="mt-14 scroll-mt-24 text-xl font-bold">Trust, ownership and operating standards</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach&apos;s operating standards are set out in its{" "}
        <Link href={localizedPath(locale, "/terms")} className="text-accent hover:underline">Terms of Service</Link>,{" "}
        <Link href={localizedPath(locale, "/refund")} className="text-accent hover:underline">Refund Policy</Link>, and{" "}
        <Link href={localizedPath(locale, "/eula")} className="text-accent hover:underline">EULA</Link>. The points that matter most to a buyer:
      </p>
      <ul className="mt-4 list-disc space-y-2 pl-5">
        {TRUST_POINTS.map((point) => (
          <li key={point} className="text-[14px] leading-relaxed text-foreground/85">{point}</li>
        ))}
      </ul>

      {/* Reviews and recognition */}
      <h2 id="reviews" className="mt-14 scroll-mt-24 text-xl font-bold">Reviews and recognition</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        Public reviews and awards on record today belong to Quasar Store, the related marketplace, not to FiveM Coach directly: Quasar Store carries the marketplace&apos;s{" "}
        <a href="https://www.trustpilot.com/review/buy.quasar-store.com" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Trustpilot reviews</a>{" "}
        and its Tebex Legends recognition. FiveM Coach&apos;s own client engagements are newer and do not yet have independently published case studies; real, verifiable product work can be seen in the{" "}
        <Link href={localizedPath(locale, "/about")} className="text-accent hover:underline">Quasar Store showcases linked from /about</Link>.
      </p>

      {/* Support standards */}
      <h2 id="support" className="mt-14 scroll-mt-24 text-xl font-bold">Support standards</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        FiveM Coach makes three concrete support commitments to members, and does not promise beyond them:
      </p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5">
        {SUPPORT_STANDARDS.map((point) => (
          <li key={point} className="text-[14px] leading-relaxed text-foreground/85">{point}</li>
        ))}
      </ul>

      {/* Values */}
      <h2 id="values" className="mt-14 scroll-mt-24 text-xl font-bold">Values</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        These are the operating principles behind FiveM Coach&apos;s coaching, audits, and done-for-you work:
      </p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5">
        {VALUES.map((v) => (
          <li key={v} className="text-[14px] leading-relaxed text-foreground/85">{v}</li>
        ))}
      </ul>

      {/* Sources and update policy */}
      <h2 id="sources" className="mt-14 scroll-mt-24 text-xl font-bold">Sources and update policy</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/85">
        The claims on this page are sourced from the profiles below and from FiveM Coach&apos;s own legal pages linked in the Trust section above.
      </p>
      <ul className="mt-4 space-y-2">
        {SOURCES.map((s) => (
          <li key={s.label} className="text-[14px]">
            <span className="text-foreground/70">{s.label}: </span>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{s.url}</a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] text-foreground/60">
        Last updated: July 23, 2026. Corrections: via the{" "}
        <Link href={localizedPath(locale, "/contact")} className="text-accent hover:underline">contact page</Link>.
        Material changes to the facts on this page will update it.
      </p>

      {/* FAQ */}
      <h2 id="faq" className="mt-14 scroll-mt-24 text-xl font-bold">Frequently asked questions</h2>
      <div className="mt-4 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-[15px] font-semibold">{f.q}</h3>
            <p className="ci-answer mt-1 text-[14px] leading-relaxed text-foreground/85">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap gap-4 text-sm">
        <Link href={localizedPath(locale, "/about")} className="font-medium text-accent hover:underline">About FiveM Coach</Link>
        <Link href={localizedPath(locale, "/pricing")} className="font-medium text-accent hover:underline">Pricing</Link>
        <Link href={localizedPath(locale, "/services")} className="font-medium text-accent hover:underline">Services</Link>
      </div>
    </main>
  );
}

