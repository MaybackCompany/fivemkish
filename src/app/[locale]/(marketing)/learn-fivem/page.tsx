import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Server, Code2, Users, ArrowRight } from "lucide-react";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates } from "@/lib/seo-meta";

// Top-funnel keyword hub for "learn fivem" / "learn lua for fivem". NOT generic
// "learn lua" (diluted by Roblox/general). Routes server-owner intent to /school
// and the /learn pillars, and developer intent to the FiveM School dev track
// (the old Quasar University tutorial site 301s here since 2026-07-12).
export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

const FAQ = [
  {
    q: "How do I learn FiveM?",
    a: "There are two tracks. To run a server, follow setup and operations guides: install the server, pick a framework, configure a script stack, and tune performance. To develop, learn Lua as it is used in FiveM (events, callbacks, natives, ox_lib) and build small resources first. Start free with the FiveM School and the server-owner pillars, then go deeper with the FiveM School developer track for scripting.",
  },
  {
    q: "Do I need to know how to code to run a FiveM server?",
    a: "No. Running a server is mostly configuration: installing artifacts, editing server.cfg, and assembling a tested script stack in the right order. You only need Lua if you want to write or modify custom resources. Most owners start by configuring proven scripts, not writing their own.",
  },
  {
    q: "How long does it take to learn FiveM?",
    a: "To launch a basic server with a guide, a weekend. To run a stable roleplay city you understand, a few weeks of setup and iteration. To develop custom scripts confidently, a few months of practice. The fastest path is to learn by shipping: stand up a server, then fix and extend it one resource at a time.",
  },
  {
    q: "Is FiveM hard to learn?",
    a: "The basics are approachable: most owners get a server running from a guide without coding. The difficulty comes from the depth, framework differences (ESX, QBCore, Qbox), dependency order, and performance tuning. Following a structured path instead of scattered forum posts is what makes it manageable.",
  },
];

const PATHS = [
  {
    icon: <Server className="h-5 w-5" />,
    title: "Run a server",
    body: "Setup, frameworks, script stacks, lag fixes, and monetization, explained step by step.",
    cta: "FiveM School",
    href: "/school",
  },
  {
    icon: <GraduationCap className="h-5 w-5" />,
    title: "Owner playbooks",
    body: "Deep guides on starting, optimizing, growing, and monetizing a serious RP city.",
    cta: "Browse the guides",
    href: "/learn",
  },
  {
    icon: <Code2 className="h-5 w-5" />,
    title: "Develop + script",
    body: "Learn Lua as FiveM uses it: events, callbacks, natives, and ox_lib, in the developer track.",
    cta: "FiveM School dev track",
    href: "/school/track/scripts",
  },
  {
    icon: <Users className="h-5 w-5" />,
    title: "Get coached",
    body: "Skip the trial and error. Scoped help and done-for-you work from the Quasar team.",
    cta: "See how it works",
    href: "/apply",
  },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const title = "Learn FiveM: How to Run and Build a FiveM Server";
  const description =
    "Learn FiveM from zero: a clear path to running a server (setup, frameworks, script stacks, performance) and developing Lua resources, with free guides and structured courses.";
  return {
    title,
    description,
    // This is the two-track starter/chooser; /learn is the deeper pillar index.
    // Both are substantive, linked pages, so this URL self-canonicalizes.
    alternates: pageAlternates(locale, "/learn-fivem"),
    openGraph: { title, description, type: "website", url: localeUrl(locale, "/learn-fivem"), images: defaultOgImages(title) },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function LearnFivemPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "Learn FiveM", path: "/learn-fivem" },
  ]);

  return (
    <div className="min-h-screen">
      {[faqLd, breadcrumb].map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          Learn FiveM: from zero to a server you can actually run
        </h1>

        <p className="mt-6 rounded-xl border border-border bg-secondary p-4 text-[15px] leading-relaxed text-foreground/90 sm:p-5">
          <span className="font-semibold">Short answer:</span> Learning FiveM splits into two tracks. To
          run a server you mostly learn configuration: install the server, pick a framework (ESX, QBCore,
          or Qbox), assemble a tested script stack, and tune performance, no coding required. To develop,
          you learn Lua as FiveM uses it: events, callbacks, natives, and ox_lib. Start free with the
          guides below, then go deeper with structured courses from the team behind 60,000+ Quasar Store
          scripts.
        </p>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">Pick your path</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PATHS.map((p) => (
            <div key={p.title} className="flex flex-col rounded-xl border border-border bg-card p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                {p.icon}
              </span>
              <p className="mt-3 font-semibold text-foreground">{p.title}</p>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.body}</p>
              <Link
                href={localeUrl(locale, p.href)}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent-hover"
              >
                {p.cta} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          Where to start, in order
        </h2>
        <ol className="mt-4 space-y-2 text-[14px] leading-relaxed text-foreground/90">
          <li>
            1. Stand up a server with{" "}
            <Link href={localeUrl(locale, "/learn/how-to-start-a-fivem-server")} className="text-accent hover:underline">
              how to start a FiveM server
            </Link>
            .
          </li>
          <li>
            2. Choose a base with{" "}
            <Link href={localeUrl(locale, "/learn/qbcore-vs-qbox-vs-esx")} className="text-accent hover:underline">
              QBCore vs QBOX vs ESX
            </Link>
            , then add the{" "}
            <Link href={localeUrl(locale, "/learn/best-fivem-scripts-stack")} className="text-accent hover:underline">
              recommended script stack
            </Link>
            .
          </li>
          <li>
            3. Keep it fast with{" "}
            <Link href={localeUrl(locale, "/learn/fivem-server-optimization")} className="text-accent hover:underline">
              FiveM server optimization
            </Link>
            .
          </li>
          <li>
            4. Ready to develop? Learn scripting in the{" "}
            <Link href={localeUrl(locale, "/school/track/scripts")} className="text-accent hover:underline">
              FiveM School developer track
            </Link>
            .
          </li>
        </ol>

        <div className="mt-10 rounded-xl border border-border bg-card p-6">
          <p className="font-semibold text-foreground">Want a shortcut?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Learning by doing is fastest with a working server to start from. Have one built and handed
            over, then learn by running it.
          </p>
          <Link
            href={localeUrl(locale, "/services#packages")}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            See done-for-you builds <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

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

