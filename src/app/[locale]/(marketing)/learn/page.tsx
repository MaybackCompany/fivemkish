import "../blog/blog-design.css";
import "./learn-design.css";

import type { Metadata } from "next";
import Link from "next/link";
import { LEARN_HUB, PILLARS } from "@/content/learn/registry";
import { localePathPrefix, DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from "@/i18n/config";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";

// /learn — FiveM Server Owner Hub (spec B): hero + the 7 pillar cards with
// stage, dek, and CTA routing. ItemList schema for the guide collection.

export const dynamic = "force-static";
export const revalidate = 3600;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

interface Props {
  params: Promise<{ locale: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

const CLUSTER_LABEL: Record<string, string> = {
  setup: "Start your server",
  frameworks: "Choose your framework",
  optimization: "Fix lag and broken scripts",
  monetization: "Monetize with Tebex",
  growth: "Get players",
  scripts: "Build a better script stack",
  ai: "Use AI safely",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const url = `${SITE_URL}${localePathPrefix(locale)}/learn`;
  return {
    // SERP cap 2026-07-12: short brand suffix so title stays <=60 chars.
    title: `${LEARN_HUB.metaTitle} | FiveM Coach`,
    description: LEARN_HUB.metaDescription,
    alternates: pageAlternates(locale, "/learn"),
    openGraph: {
      title: LEARN_HUB.metaTitle,
      description: LEARN_HUB.metaDescription,
      url,
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(LEARN_HUB.metaTitle),
    },
    twitter: { card: "summary_large_image", title: LEARN_HUB.metaTitle, description: LEARN_HUB.metaDescription, images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function LearnHubPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: LEARN_HUB.title,
    description: LEARN_HUB.metaDescription,
    itemListElement: PILLARS.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.title,
      url: `${SITE_URL}${localePathPrefix(locale)}/learn/${p.slug}`,
    })),
  };

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Learn", path: "/learn" },
  ]);

  return (
    <div className="blogx learnx min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <main id="main-content" className="pb-20">
        <header className="idx-hero px-6">
          <span className="badge">{LEARN_HUB.title}</span>
          <h1>Build a FiveM server players actually want to join.</h1>
          <p>{LEARN_HUB.heroDek}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href={`${localePathPrefix(locale)}/#get-plan`}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
            >
              Get My Server Plan
            </Link>
            <Link
              href={`${localePathPrefix(locale)}/checkup`}
              className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
            >
              Run the free Server Checkup
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            New to FiveM?{" "}
            <Link href={`${localePathPrefix(locale)}/learn-fivem`} className="font-semibold text-accent hover:underline">
              Start with the learn-FiveM path
            </Link>
            .
          </p>
        </header>

        <section className="mx-auto max-w-6xl px-6">
          <div className="learn-grid grid md:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((p, i) => (
              <Link key={p.slug} href={`${localePathPrefix(locale)}/learn/${p.slug}`} className="post-card">
                <div className="meta">
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="cat">{CLUSTER_LABEL[p.cluster]}</span>
                </div>
                <h3>{p.title}</h3>
                <p className="ex" style={{ WebkitLineClamp: 3 }}>{p.dek}</p>
                <div className="meta stage">
                  <span>{p.stage}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="learn-cta-wrap mx-auto max-w-4xl px-6 text-center">
          <div className="blk-cta" style={{ margin: 0 }}>
            <h2 style={{ fontSize: 22, fontWeight: 750, letterSpacing: "-0.022em", margin: 0, color: "var(--bx-ink)" }}>
              Not sure where to start?
            </h2>
            <p style={{ margin: "8px auto 18px", maxWidth: 440, fontSize: 14, color: "var(--bx-muted)" }}>
              Answer five questions and we point you at the right path: learn the stack, audit your build,
              or work with Quasar.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link
                href={`${localePathPrefix(locale)}/#get-plan`}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
              >
                Get My Server Plan
              </Link>
              <Link
                href={`${localePathPrefix(locale)}/blog`}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
              >
                Browse all guides
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

