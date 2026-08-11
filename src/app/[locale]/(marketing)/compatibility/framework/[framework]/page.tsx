import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, AlertTriangle } from "lucide-react";
import {
  FRAMEWORKS,
  PAIRS,
  getFramework,
  type Framework,
} from "@/content/compatibility/registry";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import {
  buildBreadcrumb,
  buildFaqPage,
  buildTechArticle,
} from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import { localePathPrefix } from "@/i18n/config";

export const dynamicParams = false;

export function generateStaticParams() {
  return FRAMEWORKS.map((f) => ({ framework: f.slug }));
}

interface Props {
  params: Promise<{ locale: string; framework: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, framework } = await params;
  const f = getFramework(framework);
  if (!f) return { title: "Not found" };

  const url = `${SITE_URL}${localePathPrefix(locale)}/compatibility/framework/${f.slug}`;
  return {
    title: `${f.name} on FiveM, Compatibility, APIs, and FiveM Coach Coverage`,
    description: f.metaDescription,
    alternates: pageAlternates(locale, `/compatibility/framework/${f.slug}`),
    openGraph: {
      title: `${f.name}, FiveM Framework Compatibility`,
      description: f.metaDescription,
      url,
      type: "article",
      images: defaultOgImages(`${f.name}, FiveM Framework Compatibility`),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

function pairsInvolving(slug: string) {
  return PAIRS.filter((p) => p.a === slug || p.b === slug);
}

function buildJsonLd(f: Framework, locale: string) {
  const url = `${SITE_URL}${localePathPrefix(locale)}/compatibility/framework/${f.slug}`;

  const techArticle = buildTechArticle({
    headline: `${f.name} on FiveM, Compatibility, APIs, and FiveM Coach Coverage`,
    description: f.metaDescription,
    url,
    mainEntityOfPage: url,
    inLanguage: "en-US",
    proficiencyLevel: "intermediate",
    dependencies: f.inventoryDefault,
    publisher: { ...publisherRef() },
    about: {
      name: f.name,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "FiveM",
    },
  });

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
    { name: "Compatibility", item: `${SITE_URL}${localePathPrefix(locale)}/compatibility` },
    { name: f.shortName, item: url },
  ]);

  const faqPage = buildFaqPage(f.faq);

  return [techArticle, breadcrumb, faqPage];
}

export default async function FrameworkPage({ params }: Props) {
  const { locale, framework } = await params;
  const f = getFramework(framework);
  if (!f) notFound();

  const jsonLd = buildJsonLd(f, locale);
  const relatedPairs = pairsInvolving(f.slug);
  const otherFrameworks = FRAMEWORKS.filter((x) => x.slug !== f.slug);

  return (
    <div className="min-h-screen">
      {jsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main className="mx-auto max-w-3xl px-4 pt-12 pb-16 md:pt-20 md:pb-24">
        <Link
          href={localizedPath(locale, "/compatibility")}
          className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          All frameworks
        </Link>

        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                f.academyCoverage === "full"
                  ? "bg-success/10 text-success"
                  : "bg-info/10 text-info"
              }`}
            >
              {f.academyCoverage === "full" ? "Full Academy support" : "Partial Academy support"}
            </span>
            <span className="rounded-md bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {f.popularityLabel}
            </span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
            {f.name} on FiveM, Compatibility, APIs, and FiveM Coach Coverage
          </h1>

          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {f.tagline}
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-border bg-secondary/40 p-5 sm:grid-cols-2">
            <Field label="Released" value={String(f.releasedYear)} />
            <Field label="Maintainer" value={f.maintainer} />
            <Field label="Player API" value={f.coreObjectAccess} mono />
            <Field label="Default inventory" value={f.inventoryDefault} />
            <Field label="Database" value={f.databaseLayer} />
            <Field label="UI system" value={f.uiSystem} />
          </dl>
        </header>

        <article className="prose prose-sm md:prose-base mt-10 max-w-none text-foreground prose-headings:font-display prose-headings:font-semibold prose-h2:mt-10 prose-h2:text-xl md:prose-h2:text-2xl prose-h3:mt-8 prose-h3:text-base md:prose-h3:text-lg prose-p:leading-relaxed prose-p:text-foreground prose-li:text-foreground prose-a:text-accent prose-a:underline prose-a:underline-offset-2 prose-strong:text-foreground">
          <h2>What it is</h2>
          {f.whatItIs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}

          <h2>When to choose {f.shortName}</h2>
          <ul>
            {f.whenToChoose.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>

          <h2>Version timeline</h2>
          <div className="not-prose space-y-3">
            {f.versionTimeline.map((m) => (
              <div
                key={m.label}
                className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <p className="font-display text-sm font-semibold text-foreground sm:w-44 shrink-0">
                  {m.label}
                </p>
                <p className="text-xs uppercase tracking-wider text-muted-foreground sm:w-12 shrink-0">
                  {m.year}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {m.notes}
                </p>
              </div>
            ))}
          </div>

          <h2>Signature code patterns</h2>
          {f.signatureExamples.map((ex) => (
            <div key={ex.title} className="not-prose mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {ex.title}
              </p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-border bg-foreground/[0.04] p-4 text-xs leading-relaxed text-foreground">
                <code>{ex.code}</code>
              </pre>
            </div>
          ))}

          <h2>Common pitfalls</h2>
          <div className="not-prose space-y-3">
            {f.commonPitfalls.map((p) => (
              <div
                key={p.title}
                className="rounded-lg border border-destructive/20 bg-destructive/[0.03] p-4"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-destructive"
                    strokeWidth={2.5}
                  />
                  <p className="font-display text-sm font-semibold text-foreground">
                    {p.title}
                  </p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {p.body}
                </p>
              </div>
            ))}
          </div>

          <h2>FiveM Coach by Quasar support for {f.shortName}</h2>
          <div className="not-prose">
            <div className="rounded-xl border border-success/20 bg-success/[0.03] p-5">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-success" strokeWidth={2.5} />
                <p className="font-display text-sm font-semibold text-foreground">
                  {f.academyCoverage === "full"
                    ? "First-class support"
                    : "Framework-agnostic coverage"}
                </p>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {f.academyNote}
              </p>
            </div>
          </div>

          <h2>Common questions about {f.shortName}</h2>
          <dl className="mt-4 space-y-5">
            {f.faq.map(({ q, a }) => (
              <div key={q}>
                <dt className="font-display text-base font-semibold text-foreground">
                  {q}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {a}
                </dd>
              </div>
            ))}
          </dl>
        </article>

        {/* Decision helper: head-to-head with this framework */}
        <section className="mt-16">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Compare {f.shortName} head-to-head
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {relatedPairs.map((p) => (
              <Link
                key={p.slug}
                href={localizedPath(locale, `/compatibility/${p.slug}`)}
                className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/40"
              >
                <p className="font-display text-sm font-semibold text-foreground">
                  {p.a.toUpperCase()} vs {p.b.toUpperCase()}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Decision tree, code diff, migration cost
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Other framework spokes */}
        <section className="mt-12">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Or read about another framework
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {otherFrameworks.map((other) => (
              <Link
                key={other.slug}
                href={localizedPath(locale, `/compatibility/framework/${other.slug}`)}
                className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/40"
              >
                <p className="font-display text-sm font-semibold text-foreground">
                  {other.name}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {other.popularityLabel}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Related blog posts */}
        {f.relatedBlogSlugs.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
              Going deeper
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {f.relatedBlogSlugs.map((slug) => (
                <Link
                  key={slug}
                  href={localizedPath(locale, `/blog/${slug}`)}
                  className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/40"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-info">
                    Blog
                  </p>
                  <p className="mt-2 font-display text-sm font-semibold leading-snug text-foreground">
                    /blog/{slug}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* CTA */}
        <section className="mt-16">
          <div className="rounded-2xl border border-border bg-secondary/40 p-6 text-center md:p-8">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Want code review on your {f.shortName} project?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              FiveM Coach by Quasar Elite puts the Store team in your weekly review.
              Bring real {f.shortName} code; leave with a working pattern.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={localizedPath(locale, "/#pricing")}
                className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                See Elite
              </Link>
              <Link
                href={localizedPath(locale, "/audit")}
                className="rounded-lg border-2 border-primary px-6 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Free assessment
              </Link>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd
        className={`mt-1 text-sm text-foreground ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

