import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, Smartphone, Siren, ShieldCheck, Gauge, ArrowRight } from "lucide-react";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates } from "@/lib/seo-meta";

// Keyword funnel asset for "best fivem scripts 2026" and variants. The head SERP
// is owned by listicle/marketplace domains (woodpunch, fivemreviews, fivemx,
// qbcore.net) — NOT a #1 ranking play for a young domain. Built per spec as a
// /store funnel + hub that consolidates our niche pillars, with an editorial
// "how to choose" angle (citable, integrity-true: no fabricated rankings).
export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

// Category hub -> existing niche pillars + /store. No fabricated "top 20".
const CATEGORIES = [
  {
    icon: <Boxes className="h-5 w-5" />,
    title: "Inventory",
    body: "The backbone of every RP economy. Pick one early; it touches every other script.",
    href: "/learn/best-fivem-inventory-scripts",
  },
  {
    icon: <Smartphone className="h-5 w-5" />,
    title: "Phone",
    body: "Comms, social, banking, and jobs in one app. The most-used script on most servers.",
    href: "/learn/best-fivem-phone-scripts",
  },
  {
    icon: <Siren className="h-5 w-5" />,
    title: "Police, EMS & MDT",
    body: "Dispatch, MDT, and job loops. What makes serious roleplay feel like a real city.",
    href: "/learn/fivem-police-ems-mdt-scripts",
  },
  {
    icon: <Gauge className="h-5 w-5" />,
    title: "The full stack",
    body: "How the categories fit together in the right dependency order, without overlap.",
    href: "/learn/best-fivem-scripts-stack",
  },
];

// Category x what-to-check matrix for the comparison table section.
const CHECKS = [
  {
    cat: "Inventory",
    check: "Framework version match and item metadata support; it touches every other script.",
    redFlag: "No documented migration path from your current inventory.",
  },
  {
    cat: "Phone",
    check: "Resmon cost while open and closed; integrations for banking, jobs, and dispatch.",
    redFlag: "High idle usage on a script every player runs all session.",
  },
  {
    cat: "Police, EMS & MDT",
    check: "Dispatch and MDT talk to your job and inventory systems out of the box.",
    redFlag: "Requires replacing core framework jobs to function.",
  },
  {
    cat: "Economy & jobs",
    check: "Hooks into your framework's money and society accounts, not its own ledger.",
    redFlag: "A parallel economy that desyncs from your main balance.",
  },
  {
    cat: "Vehicles & garages",
    check: "Ownership stored in your database schema; impound and key logic that match your rules.",
    redFlag: "Hardcoded table names that collide with your existing data.",
  },
] as const;

const VET = [
  { t: "Escrow + a real store", d: "Buy through Tebex/Cfx escrow, not a random Discord reupload. You want delivery and update guarantees, not a leaked copy." },
  { t: "Performance under load", d: "A script that idles at 0.01ms can spike under a full server. Look for resmon numbers and an active changelog, not just screenshots." },
  { t: "Framework fit", d: "A QBCore script rarely drops into ESX unmodified. Match the script to your base, or pick standalone where it exists." },
  { t: "Support that exists", d: "Free is fine for proven open-source resources, but for anything load-bearing, buy where support and updates are real." },
];

const FAQ = [
  {
    q: "What are the best FiveM scripts?",
    a: "There is no single best list, because the right scripts depend on your framework and server type. Every roleplay server needs the same core categories: an inventory, a phone, jobs (police and EMS), dispatch/MDT, an economy, and garages. Choose one strong option per category that fits your framework and performs under load, rather than stacking dozens of overlapping resources.",
  },
  {
    q: "Are free FiveM scripts safe?",
    a: "Reviewed, open-source free scripts from trusted creators are fine and many servers run them. The risk is reuploads: avoid obfuscated Lua, unknown external HTTP calls, and random Discord copies. For load-bearing systems like inventory or your phone, buying through escrow gives you delivery, updates, and support that a reupload cannot.",
  },
  {
    q: "Best scripts for QBCore vs ESX?",
    a: "Most scripts are framework-specific: a QBCore script usually will not run on ESX unless the creator ships an ESX version, and standalone scripts are the exception. Qbox keeps backward compatibility with most QBCore scripts. Decide your framework first, then buy for it, so you are not paying for conversions later.",
  },
  {
    q: "How many scripts does a FiveM server need?",
    a: "Fewer than you think. A stable launch runs well under ~80 resources. One strong script per core category beats a 200-resource starter pack you never read. Every extra resource is tick budget and another thing that can break, so add content only after the core loop is solid.",
  },
  {
    q: "What scripts are essential for a FiveM RP server?",
    a: "The core stack repeats across serious builds: inventory, jobs, housing, garage, phone, and anticheat. Pick one strong option per category that matches your framework (ESX, QBCore, or Qbox), not the one with the most sales screenshots; framework compatibility decides whether a script survives your next update, popularity does not.",
  },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const title = "Best FiveM Scripts: Pick a Stack That Performs | FiveM Coach";
  const description =
    "Skip the listicles. How to choose the best FiveM scripts by category, vet them for performance and safety, and build a stack that holds up under load.";
  return {
    title,
    description,
    alternates: pageAlternates(locale, "/best-fivem-scripts"),
    openGraph: { title, description, type: "website", url: localeUrl(locale, "/best-fivem-scripts"), images: defaultOgImages(title) },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function BestFivemScriptsPage({ params }: Props) {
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
    { name: "Best FiveM scripts", path: "/best-fivem-scripts" },
  ]);

  return (
    <div className="min-h-screen">
      {[faqLd, breadcrumb].map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          The best FiveM scripts are the ones that fit your stack
        </h1>

        <p className="mt-6 rounded-xl border border-border bg-secondary p-4 text-[15px] leading-relaxed text-foreground/90 sm:p-5">
          <span className="font-semibold">Short answer:</span> A FiveM script earns &quot;best&quot; on
          three measurable things: it is compatible with your framework, it performs under a full server,
          and its creator still ships updates and answers support. Popularity is not one of them, which is
          why there is no universal best-scripts list. Every roleplay server needs the same core
          categories: an inventory, a phone, police and EMS jobs, dispatch/MDT, an economy, and garages.
          Pick one strong option per category that passes those three checks for your framework (ESX,
          QBCore, or Qbox), instead of stacking dozens of overlapping resources. Below is how to choose,
          by the team behind 60,000+ Quasar Store scripts.
        </p>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">Choose by category</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c.title}
              href={localeUrl(locale, c.href)}
              className="flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/40"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                {c.icon}
              </span>
              <p className="mt-3 font-semibold text-foreground">{c.title}</p>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{c.body}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                See the picks <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          What to check, category by category
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The same three tests (compatibility, performance, support) look different depending on the
          category. This is the first check and the first red flag for each core system.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/60">
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Category</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Check first</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Red flag</th>
              </tr>
            </thead>
            <tbody>
              {CHECKS.map((row) => (
                <tr key={row.cat} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3 font-semibold text-foreground">{row.cat}</td>
                  <td className="px-4 py-3 text-muted-foreground">{row.check}</td>
                  <td className="px-4 py-3 text-muted-foreground">{row.redFlag}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 font-display text-xl font-bold text-foreground">
          How to vet a FiveM script before you buy
        </h2>
        <div className="mt-4 space-y-3">
          {VET.map((v) => (
            <div key={v.t} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={2.4} />
              <div>
                <p className="font-semibold text-foreground">{v.t}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{v.d}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-border bg-card p-6">
          <p className="font-semibold text-foreground">Want the stack already chosen?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse vetted, escrow-protected resources on the Quasar Store, or have a tested stack
            installed for you in the right order.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={localeUrl(locale, "/services")}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              Browse the Quasar Store <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={localeUrl(locale, "/services#packages")}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
            >
              Have it built for me
            </Link>
          </div>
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

