import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  PAIRS,
  getFramework,
  getPair,
  type Pair,
  type Framework,
} from "@/content/compatibility/registry";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import {
  buildBreadcrumb,
  buildCompareArticle,
  buildFaqPage,
} from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import { localePathPrefix } from "@/i18n/config";

export const dynamicParams = false;

export function generateStaticParams() {
  return PAIRS.map((p) => ({ pair: p.slug }));
}

interface Props {
  params: Promise<{ locale: string; pair: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, pair } = await params;
  const p = getPair(pair);
  if (!p) return { title: "Not found" };

  const a = getFramework(p.a)!;
  const b = getFramework(p.b)!;
  const url = `${SITE_URL}${localePathPrefix(locale)}/compatibility/${p.slug}`;
  const title = `${a.shortName} vs ${b.shortName} on FiveM, Decision Guide & Trade-Offs`;
  const description = `Side-by-side ${a.shortName} vs ${b.shortName}: API differences, default inventories, migration cost, decision tree, and which to pick for what kind of FiveM server.`;

  return {
    title: `${title} | FiveM Coach`,
    description,
    alternates: pageAlternates(locale, `/compatibility/${p.slug}`),
    openGraph: {
      title,
      description,
      url,
      type: "article",
      images: defaultOgImages(title),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

function buildJsonLd(p: Pair, a: Framework, b: Framework, locale: string) {
  const url = `${SITE_URL}${localePathPrefix(locale)}/compatibility/${p.slug}`;

  const article = buildCompareArticle({
    headline: `${a.shortName} vs ${b.shortName} on FiveM, Decision Guide`,
    description: `Side-by-side ${a.shortName} vs ${b.shortName}: trade-offs, decision tree, and migration cost.`,
    url,
    mainEntityOfPage: url,
    inLanguage: "en-US",
    publisher: { ...publisherRef() },
    about: [
      { name: a.name, operatingSystem: "FiveM" },
      { name: b.name, operatingSystem: "FiveM" },
    ],
  });

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
    { name: "Compatibility", item: `${SITE_URL}${localePathPrefix(locale)}/compatibility` },
    { name: `${a.shortName} vs ${b.shortName}`, item: url },
  ]);

  const faqPage = buildFaqPage(p.content.faq.map(({ q, a: ans }) => ({ q, a: ans })));

  return [article, breadcrumb, faqPage];
}

export default async function PairPage({ params }: Props) {
  const { locale, pair } = await params;
  const p = getPair(pair);
  if (!p) notFound();

  const a = getFramework(p.a)!;
  const b = getFramework(p.b)!;
  const jsonLd = buildJsonLd(p, a, b, locale);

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
          All comparisons
        </Link>

        <header className="mt-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Head-to-head
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
            {a.shortName} vs {b.shortName}, Which FiveM substrate should you
            actually pick?
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Real trade-offs, not vibes. Decision tree, side-by-side
            differences, migration cost, and a verdict you can act on.
          </p>
        </header>

        {/* At-a-glance comparison */}
        <section className="mt-10">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
            At a glance
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <CandidateCard f={a} />
            <CandidateCard f={b} />
          </div>
        </section>

        {/* Decision tree */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-semibold md:text-2xl">
            Decision tree
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Walk these in order. The first one that&apos;s true makes the
            decision for you.
          </p>
          <ol className="mt-5 space-y-4">
            {p.content.decisionTree.map((step, i) => (
              <li
                key={step.question}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-display text-sm font-semibold text-foreground">
                      {step.question}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      → {step.choose}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Key differences table */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-semibold md:text-2xl">
            Key differences
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/30">
                <tr>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    Aspect
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    {a.shortName}
                  </th>
                  <th className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                    {b.shortName}
                  </th>
                </tr>
              </thead>
              <tbody>
                {p.content.keyDifferences.map((row) => (
                  <tr key={row.aspect} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-3 font-display text-xs font-semibold text-foreground">
                      {row.aspect}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.a}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.b}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Migration cost */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-semibold md:text-2xl">
            Migration cost
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            What it actually costs to switch in either direction.
          </p>
          <div className="mt-5 space-y-3">
            {p.content.migrationDirection.map((m) => {
              const fromF = getFramework(m.from)!;
              const toF = getFramework(m.to)!;
              return (
                <div
                  key={`${m.from}-${m.to}`}
                  className="rounded-xl border border-border bg-card p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-foreground">
                      {fromF.shortName}
                    </span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                    <span className="font-display text-sm font-semibold text-foreground">
                      {toF.shortName}
                    </span>
                    <span
                      className={`ml-auto rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        m.cost === "low"
                          ? "bg-success/10 text-success"
                          : m.cost === "moderate"
                            ? "bg-warning/15 text-warning-foreground"
                            : "bg-destructive/10 text-destructive"
                      }`}
                    >
                      {m.cost} cost
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {m.notes}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Verdict */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-semibold md:text-2xl">
            Verdict
          </h2>
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                Choose {a.shortName} if
              </p>
              <p className="mt-2 text-sm leading-relaxed text-foreground">
                {p.content.verdict.chooseA}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                Choose {b.shortName} if
              </p>
              <p className="mt-2 text-sm leading-relaxed text-foreground">
                {p.content.verdict.chooseB}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Either is fine if
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {p.content.verdict.either}
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-semibold md:text-2xl">
            Common questions
          </h2>
          <dl className="mt-4 space-y-5">
            {p.content.faq.map(({ q, a: answer }) => (
              <div key={q}>
                <dt className="font-display text-base font-semibold text-foreground">
                  {q}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Internal links */}
        <section className="mt-16">
          <h2 className="font-display text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Read deeper on either framework
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href={localizedPath(locale, `/compatibility/framework/${a.slug}`)}
              className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/40"
            >
              <p className="font-display text-sm font-semibold text-foreground">
                {a.name}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {a.tagline}
              </p>
            </Link>
            <Link
              href={localizedPath(locale, `/compatibility/framework/${b.slug}`)}
              className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/40"
            >
              <p className="font-display text-sm font-semibold text-foreground">
                {b.name}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {b.tagline}
              </p>
            </Link>
          </div>
        </section>

        {/* CTA */}
        <section className="mt-16">
          <div className="rounded-2xl border border-border bg-secondary/40 p-6 text-center md:p-8">
            <h2 className="font-display text-xl font-semibold md:text-2xl">
              Still on the fence?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              FiveM Coach by Quasar supports {a.shortName} and {b.shortName} as
              first-class targets. Take the free assessment and we&apos;ll
              recommend based on your actual project, not theory.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={localizedPath(locale, "/audit")}
                className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Take the assessment
              </Link>
              <Link
                href={localizedPath(locale, "/#pricing")}
                className="rounded-lg border-2 border-primary px-6 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                See pricing
              </Link>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}

function CandidateCard({ f }: { f: Framework }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="font-display text-base font-semibold text-foreground">
        {f.name}
      </p>
      <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
        {f.popularityLabel} · since {f.releasedYear}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {f.tagline}
      </p>
    </div>
  );
}

