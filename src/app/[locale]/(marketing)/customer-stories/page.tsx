import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { databaseProofStories, proofInitials } from "@/components/landing-v3/testimonial-proof";
import { PUBLISHED_STATIC_TESTIMONIALS } from "@/data/testimonials";
import { LOCALE_META } from "@/i18n/config";
import { ORG_ID, SITE_URL, WEBSITE_ID } from "@/lib/brand";
import { db } from "@/lib/db";
import { buildBreadcrumb, buildWebPage, serializeJsonLd } from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  publicPageRobots,
} from "@/lib/seo-meta";

interface PageProps {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveMCoach Customer Stories";
const DESCRIPTION =
  "Read customer stories only after their exact wording and display consent have been retained and approved.";

async function loadApprovedDatabaseStories() {
  try {
    const testimonials = await db.testimonial.findMany({
      where: { approved: true, canFeature: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        biggestWin: true,
        pathType: true,
        user: { select: { displayName: true } },
      },
    });
    return databaseProofStories({
      testimonials: testimonials.map((story) => ({ ...story, displayName: story.user.displayName })),
    });
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const url = localeUrl(locale, "/customer-stories");

  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/customer-stories"),
    robots: publicPageRobots(locale, "/customer-stories"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      type: "website",
      url,
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function CustomerStoriesPage({ params }: PageProps) {
  const locale = normalizeLocale((await params).locale);
  const staticStories = PUBLISHED_STATIC_TESTIMONIALS.map((story) => ({
    ...story,
    sourceId: story.evidenceId,
    evidenceId: story.evidenceId,
  }));
  const seen = new Set(staticStories.map((story) => `${story.name.toLowerCase()}\n${story.quote}`));
  const databaseStories = (await loadApprovedDatabaseStories())
    .filter((story) => !seen.has(`${story.name.toLowerCase()}\n${story.quote}`))
    .map((story) => ({ ...story, evidenceId: `database-testimonial:${story.sourceId}`, avatar: undefined }));
  const stories = [...staticStories, ...databaseStories];
  const canonicalUrl = localeUrl(locale, "/customer-stories");
  const schemas = [
    buildWebPage({
      id: `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: TITLE,
      isPartOfId: WEBSITE_ID,
      aboutId: ORG_ID,
      inLanguage: LOCALE_META[locale].intlLocale,
      speakableSelectors: ["h1", ".customer-stories-summary"],
    }),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}/` },
      { name: "Customer Stories", item: canonicalUrl },
    ]),
  ];

  return (
    <main id="main-content" className="bg-background text-foreground">
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      ))}
      <section className="border-b border-border py-20 sm:py-28">
        <div className="mx-auto max-w-5xl px-6 text-center">
          <p className="lv3-eyebrow">Customer stories</p>
          <h1 className="mx-auto mt-4 max-w-4xl text-balance text-4xl font-medium tracking-[-0.035em] sm:text-6xl">
            Customer proof, published only when the record is complete.
          </h1>
          <p className="customer-stories-summary mx-auto mt-6 max-w-2xl text-pretty text-base leading-7 text-muted-foreground">
            Approved stories appear only when the exact customer wording and display consent are retained in the testimonial record.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={localizedPath(locale, "/checkup")} className="lv3-button lv3-button--primary lv3-magic-button">Find My Plan</Link>
            <Link href={localizedPath(locale, "/#pricing")} className="lv3-button lv3-button--secondary">See Plans</Link>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24" aria-labelledby="all-customer-stories">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-2xl">
            <p className="lv3-eyebrow">Published proof</p>
            <h2 id="all-customer-stories" className="mt-3 text-3xl font-medium tracking-[-0.025em] sm:text-4xl">Exact wording and consent come before promotion.</h2>
          </div>
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
            {stories.length === 0 ? (
              <p className="rounded-2xl border border-border bg-card p-6 text-base leading-7 text-muted-foreground" data-proof-state="withheld">
                No customer story is published until its exact wording and display consent are on record.
              </p>
            ) : stories.map((story) => (
              <article key={story.sourceId} data-evidence-id={story.evidenceId} className="mb-4 break-inside-avoid rounded-2xl border border-border bg-card p-6">
                <blockquote className="text-pretty text-base leading-7 text-foreground">&ldquo;{story.quote}&rdquo;</blockquote>
                <footer className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                  {story.avatar ? (
                    <Image src={story.avatar} alt={`${story.name}'s avatar`} width={44} height={44} className="size-11 rounded-lg object-cover ring-1 ring-border" />
                  ) : (
                    <span className="flex size-11 items-center justify-center rounded-lg bg-secondary text-xs font-semibold ring-1 ring-border" aria-hidden="true">{proofInitials(story.name)}</span>
                  )}
                  <div className="min-w-0"><strong className="block text-sm">{story.name}</strong><span className="block text-xs text-muted-foreground">{story.role}</span></div>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
