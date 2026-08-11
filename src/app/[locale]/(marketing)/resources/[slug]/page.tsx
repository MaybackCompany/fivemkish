import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { RESOURCES } from "./content";
import { localizedPath } from "@/lib/member-navigation";
import { DEFAULT_OG_IMAGE, NOINDEX_ROBOTS, SITE_URL, pageAlternates } from "@/lib/seo-meta";
import { localePathPrefix } from "@/i18n/config";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Metadata — these are public, free-plan guide pages with real long-form
// content, so they carry full title/description/canonical/hreflang/OG.
// ---------------------------------------------------------------------------

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resource = RESOURCES[slug];

  if (!resource) {
    return {
      title: "Resource not found | FiveM Coach",
      robots: NOINDEX_ROBOTS,
    };
  }

  const title = `${resource.title} | FiveM Coach`;
  const description = resource.intro.replace(/\s+/g, " ").trim().slice(0, 160);
  const ogImage = DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: pageAlternates(locale, `/resources/${slug}`),
    openGraph: {
      type: "article",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: resource.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

// ---------------------------------------------------------------------------
// Page component (Server Component for SEO)
// ---------------------------------------------------------------------------

export default async function ResourcePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const resource = RESOURCES[slug];

  if (!resource) {
    notFound();
  }

  const tocItems = resource.sections.map((s) => ({
    id: s.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    label: s.heading,
  }));

  const canonicalUrl = `${SITE_URL}${localePathPrefix(locale)}/resources/${slug}`;
  const howToSchema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: resource.title,
    description: resource.intro.replace(/\s+/g, " ").trim(),
    step: resource.sections.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.heading,
      url: `${canonicalUrl}#${s.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    })),
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
      { "@type": "ListItem", position: 2, name: "Quick-win Guides", item: `${SITE_URL}${localePathPrefix(locale)}/resources` },
      { "@type": "ListItem", position: 3, name: resource.title, item: canonicalUrl },
    ],
  };

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-8">
        {/* Breadcrumb */}
        <nav className="mb-6 text-sm text-muted-foreground">
          <Link href={localizedPath(locale, "/dashboard")} className="transition-colors hover:text-foreground">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">{resource.title}</span>
        </nav>

        <div className="flex gap-8">
          {/* Main content */}
          <div className="min-w-0 flex-1">
            {/* Header */}
            <div className="mb-8">
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="text-3xl" aria-hidden="true">
                  {resource.emoji}
                </span>
                <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
                  {resource.pathLabel} Path
                </span>
                {resource.duration && (
                  <span className="text-xs text-muted-foreground">
                    {resource.duration}
                  </span>
                )}
                {resource.difficulty && (
                  <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                    {resource.difficulty}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                {resource.title}
              </h1>
              <p className="mt-3 text-base text-muted-foreground leading-relaxed">
                {resource.intro}
              </p>
            </div>

            {/* Prerequisites */}
            {resource.prerequisites && resource.prerequisites.length > 0 && (
              <div className="mb-8 rounded-xl border border-border bg-muted/30 p-5">
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Prerequisites
                </h2>
                <ul className="space-y-2">
                  {resource.prerequisites.map((p, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-foreground">
                      <span className="mt-1 text-accent">&#10003;</span>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Sections */}
            <div className="space-y-10">
              {resource.sections.map((section, sIdx) => {
                const sectionId = section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                return (
                  <section key={sectionId} id={sectionId} className="scroll-mt-24">
                    <div className="rounded-xl border border-border bg-card p-6">
                      <h2 className="mb-5 font-display text-lg font-semibold text-foreground">
                        {resource.sections.length > 3 && (
                          <span className="mr-2 text-muted-foreground">
                            {sIdx + 1}.
                          </span>
                        )}
                        {section.heading}
                      </h2>

                      <div className="space-y-4">
                        {section.blocks.map((block, bIdx) => {
                          if (block.type === "text") {
                            return (
                              <p key={bIdx} className="text-sm text-foreground leading-relaxed">
                                {block.content}
                              </p>
                            );
                          }

                          if (block.type === "list") {
                            return (
                              <ul key={bIdx} className="space-y-2.5">
                                {block.items!.map((item, i) => (
                                  <li key={i} className="flex items-start gap-3 text-sm text-foreground leading-relaxed">
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            );
                          }

                          if (block.type === "code") {
                            return (
                              <div key={bIdx} className="group relative">
                                {block.label && (
                                  <div className="rounded-t-lg border border-b-0 border-border bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">
                                    {block.label}
                                  </div>
                                )}
                                <pre className={`overflow-x-auto ${block.label ? "rounded-b-lg rounded-t-none" : "rounded-lg"} border border-border bg-[oklch(0.16_0.01_70)] p-4 text-sm leading-relaxed text-[oklch(0.9_0.01_70)]`}>
                                  <code>{block.content}</code>
                                </pre>
                              </div>
                            );
                          }

                          if (block.type === "tip") {
                            return (
                              <div key={bIdx} className="rounded-lg border-l-4 border-l-accent bg-accent/5 p-4">
                                <p className="text-sm font-medium text-foreground">
                                  {block.content}
                                </p>
                              </div>
                            );
                          }

                          if (block.type === "warning") {
                            return (
                              <div key={bIdx} className="rounded-lg border-l-4 border-l-destructive bg-destructive/5 p-4">
                                <p className="text-sm font-medium text-foreground">
                                  {block.content}
                                </p>
                              </div>
                            );
                          }

                          if (block.type === "expected") {
                            return (
                              <div key={bIdx} className="rounded-lg border border-success/30 bg-success/5 p-4">
                                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-success">
                                  Expected Result
                                </p>
                                <p className="text-sm text-foreground">{block.content}</p>
                              </div>
                            );
                          }

                          return null;
                        })}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Completion section */}
            {resource.completion && (
              <div className="mt-10 rounded-xl border border-accent/30 bg-accent/5 p-6">
                <h2 className="mb-2 font-display text-lg font-semibold text-foreground">
                  {resource.completion.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {resource.completion.summary}
                </p>
              </div>
            )}

            {/* Next Action */}
            {resource.nextAction && (
              <div className="mt-8 flex justify-center">
                <Link
                  href={localizedPath(locale, resource.nextAction.href)}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-3 font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {resource.nextAction.label}
                  <span aria-hidden="true">{"\u2192"}</span>
                </Link>
              </div>
            )}

            {/* Related resources */}
            {resource.related && resource.related.length > 0 && (
              <div className="mt-10">
                <h2 className="mb-4 font-display text-base font-semibold text-foreground">
                  Related Resources
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {resource.related.map((r) => (
                    <Link
                      key={r.slug}
                      href={localizedPath(locale, `/resources/${r.slug}`)}
                      className="group rounded-lg border border-border bg-card p-4 transition-colors duration-150 hover:border-accent/50"
                    >
                      <p className="text-sm font-medium text-foreground group-hover:text-accent transition-colors">
                        {r.title}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sticky TOC sidebar (desktop only) */}
          {tocItems.length > 2 && (
            <div className="hidden w-[220px] shrink-0 xl:block">
              <nav className="sticky top-20">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  On this page
                </p>
                <ul className="space-y-2">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

