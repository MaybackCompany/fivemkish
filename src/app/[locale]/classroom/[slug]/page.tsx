export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession, canAccessCourseSync, getGrantedCourseIds } from "@/lib/access-control";
import { LessonWorkspaceBySlug } from "@/components/classroom-forge/LessonWorkspaceBySlug";
import { GatedCoursePreview } from "./GatedCoursePreview";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { DEFAULT_OG_IMAGE, NOINDEX_ROBOTS, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";

/* ─── Metadata ───────────────────────────────────────── */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const course = await db.course.findUnique({
    where: { slug },
    select: {
      title: true,
      description: true,
      coverImage: true,
      published: true,
      hidden: true,
      indexable: true,
      archivedAt: true,
    },
  });

  // Missing / unpublished / hidden courses must never be indexed. A published
  // course is the only crawlable shape (the page renders an sr-only outline +
  // Course JSON-LD for it).
  if (!course || !course.published || course.hidden || !course.indexable || course.archivedAt) {
    return {
      title: "Course not found | FiveM Coach",
      robots: NOINDEX_ROBOTS,
    };
  }

  const title = `${course.title} | FiveM Coach`;
  const description =
    (course.description?.replace(/\s+/g, " ").trim().slice(0, 160) ||
      `Learn ${course.title} at FiveM Coach: structured FiveM coaching for server owners and Lua developers.`);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://fivemcoach.com";
  const ogImage = course.coverImage
    ? course.coverImage.startsWith("http")
      ? course.coverImage
      : `${siteUrl}${course.coverImage}`
    : DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: pageAlternates(locale, `/classroom/${slug}`),
    openGraph: {
      type: "article",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: course.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/* ─── Types ──────────────────────────────────────────── */

interface CourseOutline {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  permissionLevel: number;
  published: boolean;
  modules: {
    id: string;
    title: string;
    position: number;
    lessons: {
      id: string;
      title: string;
      position: number;
      contentType: string;
    }[];
  }[];
}

/* ─── JSON-LD Generator ─────────────────────────────── */

function generateCourseJsonLd(course: CourseOutline, siteUrl: string) {
  const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const isFree = course.permissionLevel <= 1;

  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.description || `Learn ${course.title} at FiveM Coach`,
    provider: publisherRef(),
    url: `${siteUrl}/classroom/${course.slug}`,
    ...(course.coverImage
      ? {
          image: course.coverImage.startsWith("http")
            ? course.coverImage
            : `${siteUrl}${course.coverImage}`,
        }
      : {}),
    numberOfCredits: totalLessons,
    isAccessibleForFree: isFree,
    ...(isFree
      ? {}
      : {
          offers: {
            "@type": "Offer",
            category: "Paid",
            availability: "https://schema.org/InStock",
          },
        }),
    hasCourseInstance: course.modules.map((mod) => ({
      "@type": "CourseInstance",
      name: mod.title,
      courseWorkload: `${mod.lessons.length} lessons`,
    })),
  };
}

/* ─── Page Component (Server) ────────────────────────── */

export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, slug } = await params;
  // Deep-link: ?lesson=<sourceSlug> opens that lesson initially (resolved within
  // the course by Lesson.slug; falls back to the first lesson when absent/unknown).
  const sp = await searchParams;
  const lessonParam = sp.lesson;
  const initialLessonSlug = Array.isArray(lessonParam) ? lessonParam[0] : lessonParam;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://fivemcoach.com";

  // Fetch course outline server-side (crawlable by search engines)
  const course = await db.course.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      coverImage: true,
      permissionLevel: true,
      published: true,
      hidden: true,
      modules: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          lessons: {
            where: { published: true },
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              position: true,
              contentType: true,
            },
          },
        },
      },
    },
  });

  // Not found
  if (!course) {
    return (
      <div className="min-h-dvh bg-background">
        <Navbar />
        <div className="mx-auto max-w-lg py-20 text-center">
          <p className="text-lg text-muted-foreground mb-4">Course not found.</p>
          <Link
            href={localizedPath(locale, "/classroom")}
            className="text-accent hover:text-accent-hover text-sm font-medium"
          >
            Back to Videos
          </Link>
        </div>
      </div>
    );
  }

  // Check auth & permissions. Admin = live Discord Director check (DB role alone
  // is not trusted); access also honors lifetime + per-course AccessGrant.
  const session = await getSession();
  const isAdmin = await isAdminSession(session);
  const grantedCourseIds = await getGrantedCourseIds(session?.user?.id);
  const hasAccess = canAccessCourseSync(session, course, isAdmin, grantedCourseIds);
  const isFree = course.permissionLevel <= 1;

  // The canonical course route is always the published student experience.
  // Classroom authors preview drafts through the separately gated /manage/preview route.
  if (!course.published) {
    return (
      <div className="min-h-dvh bg-background">
        <Navbar />
        <div className="mx-auto max-w-lg py-20 text-center">
          <p className="text-lg text-muted-foreground mb-4">Course not found.</p>
          <Link
            href={localizedPath(locale, "/classroom")}
            className="text-accent hover:text-accent-hover text-sm font-medium"
          >
            Back to Videos
          </Link>
        </div>
      </div>
    );
  }

  const totalLessons = course.modules.reduce(
    (acc, m) => acc + m.lessons.length,
    0
  );

  // JSON-LD structured data for SEO
  const jsonLd = generateCourseJsonLd(course, siteUrl);
  const jsonLdProps = {
    dangerouslySetInnerHTML: { __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }, // frontend-design-engineer-ignore unsafe-html -- '<' escaped.
  };

  return (
    <>
      {/* JSON-LD structured data, visible to all crawlers */}
      <script
        type="application/ld+json"
        {...jsonLdProps}
      />

      {/* SEO-visible course outline, crawlable server-rendered HTML */}
      {/* This is always rendered for crawlers, styled as sr-only when
          the interactive viewer is shown so it doesn't duplicate visually */}
      {hasAccess ? (
        <>
          {/* Hidden from sighted users but crawlable by search engines.
              A <div role="region"> (not <section>): landing-v2.css ships an
              UNLAYERED global `section { position:relative; padding:clamp(...) }`
              that beats the LAYERED Tailwind .sr-only whenever the landing CSS
              chunk is in the DOM (any client-side nav from the landing keeps it
              loaded) — the "hidden" outline then became a ~150px in-flow void
              above the player/admin editor. */}
          <div role="region" className="sr-only" aria-label="Course outline">
            <h1>{course.title}</h1>
            <p>{course.description}</p>
            <p>
              {totalLessons} lessons across {course.modules.length} modules
              {isFree ? ", Free course" : ", Premium course"}
            </p>
            <nav aria-label="Course curriculum">
              {course.modules.map((mod) => (
                <div key={mod.id}>
                  <h2>{mod.title}</h2>
                  <ul>
                    {mod.lessons.map((lesson) => (
                      <li key={lesson.id}>{lesson.title}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* Interactive course player (Classroom Forge). Admin editing lives at
              /classroom/manage, so the student player carries no inline admin. */}
          <LessonWorkspaceBySlug
            slug={slug}
            initialLessonSlug={initialLessonSlug}
            locale={locale}
          />
        </>
      ) : (
        /* Gated preview, visible outline with purchase CTA */
        <GatedCoursePreview
          locale={locale}
          course={course}
          isFree={isFree}
          isLoggedIn={!!session}
          totalLessons={totalLessons}
        />
      )}
    </>
  );
}

