import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";
import { localePathPrefix } from "@/i18n/config";

// B22: the /compare spokes existed but the hub did not (orphaned). A real index
// page links them, gives the cluster an internal-linking root, and is indexable.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "FiveM Coach vs the Alternatives | Compare",
    description:
      "How FiveM Coach compares to YouTube tutorials, Udemy courses, freelancers, and Discord help: time to results, support, and cost.",
    alternates: pageAlternates(locale, "/compare"),
    openGraph: {
      title: "FiveM Coach vs the Alternatives",
      description:
        "How FiveM Coach compares to YouTube, Udemy, freelancers, and Discord help: time to results, support, and cost.",
      images: defaultOgImages("FiveM Coach vs the Alternatives"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

// `path` overrides the default /compare/<slug> for comparisons that live
// outside this folder. quasar-store-vs-custom-fivem-scripts is one of those: it
// is a comparison page by content but a top-level route by URL, and until
// 2026-08-09 nothing on the site linked to it at all. It was one of two true
// orphans in the live link graph, reachable only through the sitemap.
const COMPARISONS: { slug: string; title: string; blurb: string; path?: string }[] = [
  { slug: "youtube", title: "vs Free YouTube Tutorials", blurb: "Speed, support, and content freshness against piecing it together from videos." },
  { slug: "udemy", title: "vs Udemy Courses", blurb: "Live guidance and a real community against a static recorded course." },
  { slug: "freelancers", title: "vs Hiring Freelancers", blurb: "Predictable scope and ongoing support against one-off contractor risk." },
  { slug: "discord", title: "vs Free Discord Help", blurb: "Structured, accountable guidance against scattered volunteer answers." },
  { slug: "cfx-marketplace", title: "vs the Cfx Marketplace", blurb: "Where the official 0%-fee marketplace fits, and what curation + support add on top." },
  {
    slug: "quasar-store-vs-custom-fivem-scripts",
    path: "/quasar-store-vs-custom-fivem-scripts",
    title: "Quasar Store vs custom scripts",
    blurb: "When an off-the-shelf script is the right call, and when the build has to be yours.",
  },
];

export default async function CompareHubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <div className="min-h-screen">
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          How FiveM Coach by Quasar compares
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Weighing your options for building a FiveM server? Here is how working with the team behind
          60,000+ Quasar Store scripts stacks up against the common alternatives.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {COMPARISONS.map((c) => (
            <Link
              key={c.slug}
              href={`${localePathPrefix(locale)}${c.path ?? `/compare/${c.slug}`}`}
              className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-semibold text-foreground">{c.title}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{c.blurb}</p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

