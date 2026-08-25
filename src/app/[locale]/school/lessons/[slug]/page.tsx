export const dynamic = "force-dynamic";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { type ComponentType, type ReactNode } from "react";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";

import { LessonShell, type ShellModule } from "@/components/fqs/lesson-shell";
import { LessonPaywall } from "@/components/fqs/lesson-paywall";
import { getLessonLookup, isFreeLesson, PATHS } from "@/lib/curriculum";
import { buildLessonPreview } from "@/lib/lesson-preview";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  NOINDEX_ROBOTS,
  pageAlternates,
  SITE_URL,
} from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { serializeJsonLd } from "@/lib/jsonld";
import { schoolViewerAccess } from "../../gate";
import { localePathPrefix } from "@/i18n/config";

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

interface LessonManifestItem {
  slug: string;
  title: string;
  sourcePath: string;
  toc: Array<{ href: string; label: string }>;
}

// Track C is merged into B: gameworld lessons render under the Track B shell.
const TRACK_LETTER: Record<string, string> = { server: "A", scripts: "B", gameworld: "B" };

// Ported lesson MDX + manifest now live under src/content/lessons.
const contentDir = path.join(process.cwd(), "src", "content", "lessons");

/** Track B's module roadmap, with Track C's modules appended (B absorbs C). */
function scriptsMergedModules(): ShellModule[] {
  const b = PATHS.find((p) => p.id === "scripts");
  const c = PATHS.find((p) => p.id === "gameworld");
  const merged = [...(b?.modules ?? []), ...(c?.modules ?? [])];
  return merged.map((m) => ({
    num: m.num,
    title: m.title,
    lessons: m.lessons.map((l) => ({ slug: l.slug, title: l.title, tier: l.tier, bonus: l.bonus })),
  }));
}

const readManifest = unstable_cache(async (): Promise<LessonManifestItem[]> => {
  const source = await readFile(path.join(contentDir, "manifest.json"), "utf8");
  return JSON.parse(source) as LessonManifestItem[];
}, ["school-lesson-manifest"], { revalidate: 300 });

async function getManifestItem(slug: string): Promise<LessonManifestItem | undefined> {
  const manifest = await readManifest();
  return manifest.find((item) => item.slug === slug);
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const manifest = await readManifest();
  return manifest.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const locale = normalizeLocale(raw.locale);
  const item = await getManifestItem(raw.slug);
  if (!item) return { title: "Lesson not found · FiveM School" };

  const lookup = getLessonLookup(raw.slug);
  const title = `${item.title} · FiveM School`;
  // Per-lesson blurb from the curriculum is a clean, factual one-liner; fall back
  // to a generic school description if a slug ever lacks a lookup entry.
  const description =
    lookup?.lesson.blurb ??
    "A FiveM School lesson from the team behind the biggest FiveM store: setup, frameworks, script stacks, and performance, explained step by step.";
  const path = `/school/lessons/${raw.slug}`;

  // Free lessons (first module of each track) are real indexable content. Every
  // other lesson is a member-gated preview shell, so noindex it to keep thin
  // gated pages out of the index while free lessons stay indexable.
  const free = isFreeLesson(raw.slug);

  return {
    title,
    description,
    alternates: pageAlternates(locale, path),
    openGraph: {
      title,
      description,
      type: "article",
      url: localeUrl(locale, path),
      images: defaultOgImages(title),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
    ...(free ? {} : { robots: NOINDEX_ROBOTS }),
  };
}

export default async function LessonPage({ params }: PageProps) {
  const { locale, slug } = await params;

  const [access, item, lookup] = await Promise.all([
    schoolViewerAccess(),
    getManifestItem(slug),
    Promise.resolve(getLessonLookup(slug)),
  ]);

  if (!item || !lookup) {
    notFound();
  }

  // Free lessons (the first module of each track) render in full to everyone,
  // crawlers included. Every other lesson is full for members and a first-section
  // preview for everyone else.
  const free = isFreeLesson(slug);
  const fullAccess = access.isMember || free;

  // Lessons render from MDX. Path is relative to this route file:
  // src/app/[locale]/school/lessons/[slug] -> src/content/lessons
  let MdxContent: ComponentType | null = null;
  try {
    const mod = await import(`../../../../../content/lessons/${slug}.mdx`);
    MdxContent = mod.default as ComponentType;
  } catch {
    MdxContent = null;
  }
  if (!MdxContent) {
    notFound();
  }

  const trackPath = lookup.path;
  // gameworld is folded into the Track B shell so the roadmap shows B + C.
  const isGameworld = trackPath?.id === "gameworld";
  const trackId = isGameworld ? "scripts" : trackPath?.id ?? "scripts";
  const modules: ShellModule[] =
    trackId === "scripts"
      ? scriptsMergedModules()
      : (trackPath?.modules ?? []).map((m) => ({
          num: m.num,
          title: m.title,
          lessons: m.lessons.map((l) => ({ slug: l.slug, title: l.title, tier: l.tier, bonus: l.bonus })),
        }));

  // Members and free lessons render the full body; everyone else gets the
  // first-section preview with the rest behind the paywall card.
  let shellBody: ReactNode;
  if (fullAccess) {
    shellBody = <MdxContent />;
  } else {
    const { freeContent, sectionsShown } = await buildLessonPreview(slug, item.toc);
    const lockedSections = item.toc
      .slice(sectionsShown)
      .map((t) => ({ label: t.label }));
    shellBody = (
      <LessonPaywall
        locale={locale}
        isLoggedIn={access.isLoggedIn}
        freeContent={freeContent}
        lockedSections={lockedSections}
        lessonTitle={lookup.lesson.title}
      />
    );
  }

  // Paywalled structured data: declare the gated section so search engines treat
  // the preview as a metered paywall, not cloaking. Free lessons are fully open.
  const lessonUrl = `${SITE_URL}${localePathPrefix(locale)}/school/lessons/${slug}`;
  const learningLd = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: lookup.lesson.title,
    url: lessonUrl,
    // Accessibility is a property of the published lesson, not of the current
    // visitor's session. A signed-in member must not make a paid lesson appear
    // free in crawler-visible structured data.
    isAccessibleForFree: free,
    ...(free
      ? {}
      : {
          hasPart: {
            "@type": "WebPageElement",
            isAccessibleForFree: false,
            cssSelector: ".lesson-paywall",
          },
        }),
    isPartOf: {
      "@type": "Course",
      name: "FiveM School",
      url: `${SITE_URL}${localePathPrefix(locale)}/school`,
    },
    provider: publisherRef(),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(learningLd) }}
      />
      <LessonShell
        slug={slug}
        trackId={trackId}
        trackLetter={TRACK_LETTER[trackPath?.id ?? "scripts"] ?? "B"}
        trackTitle={isGameworld ? "Write scripts" : trackPath?.title ?? "Write scripts"}
        modules={modules}
        moduleNum={lookup.module.num}
        moduleTitle={lookup.module.title}
        prev={lookup.prev ? { slug: lookup.prev.slug, title: lookup.prev.title } : null}
        next={lookup.next ? { slug: lookup.next.slug, title: lookup.next.title } : null}
        toc={item.toc}
      >
        {shellBody}
      </LessonShell>
    </>
  );
}
