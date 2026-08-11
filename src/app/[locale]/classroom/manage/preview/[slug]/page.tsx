export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import { hasReadyQuizJson } from "@/lib/classroom-forge/quiz";
import { LessonWorkspace } from "@/components/classroom-forge/LessonWorkspace";
import type { Course } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

export const metadata: Metadata = {
  title: "Preview as student | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

/**
 * Kishi-only "preview as student" route. Renders the EXACT student workspace
 * (`LessonWorkspace`, which already provides its own `ClassroomForgeShell`
 * player shell) with no authoring controls — the admin sees what a learner sees,
 * including unpublished/draft courses. Non-admins get a 404 so it is not even
 * discoverable.
 */
export default async function ClassroomPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, slug } = await params;

  const session = await getSession();
  if (!(await isClassroomAdmin(session))) notFound();

  const record = await db.course.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      published: true,
      kind: true,
      modules: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          lessons: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              published: true,
              slug: true,
              position: true,
              kind: true,
              contentType: true,
              videoUrl: true,
              videoAssetId: true,
              embedUrl: true,
              pdfUrl: true,
              codeLanguage: true,
              codeContent: true,
              durationSeconds: true,
              richText: true,
              transcript: true,
              transcriptsJson: true,
              attachmentsJson: true,
              blocksJson: true,
              linkedCourseSlugs: true,
              thumbnail: true,
              // Selected only to derive hasQuiz — the answer key is NEVER shipped.
              quizJson: true,
            },
          },
        },
      },
    },
  });

  if (!record) notFound();

  // Map to the viewer `Course` shape. Progress is rendered as a fresh student
  // view (nothing completed) so the preview is deterministic, not the admin's own.
  const course: Course = {
    id: record.id,
    title: record.title,
    slug: record.slug,
    description: record.description ?? "",
    published: record.published,
    kind: record.kind,
    modules: record.modules.map((mod) => ({
      id: mod.id,
      title: mod.title,
      position: mod.position,
      lessons: mod.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        published: lesson.published,
        slug: lesson.slug,
        position: lesson.position,
        kind: lesson.kind,
        contentType: lesson.contentType,
        videoUrl: lesson.videoUrl,
        videoAssetId: lesson.videoAssetId,
        embedUrl: lesson.embedUrl,
        pdfUrl: lesson.pdfUrl,
        codeLanguage: lesson.codeLanguage,
        codeContent: lesson.codeContent,
        durationSeconds: lesson.durationSeconds,
        richText: lesson.richText,
        transcript: lesson.transcript,
        transcriptsJson: lesson.transcriptsJson,
        attachmentsJson: lesson.attachmentsJson,
        blocksJson: lesson.blocksJson,
        linkedCourseSlugs: lesson.linkedCourseSlugs,
        thumbnail: lesson.thumbnail,
        completed: false,
        completedAt: null,
        hasQuiz: hasReadyQuizJson(lesson.quizJson),
      })),
    })),
  };

  const sp = await searchParams;
  const lessonParam = sp.lesson;
  const initialLessonSlug = Array.isArray(lessonParam) ? lessonParam[0] : lessonParam ?? null;

  return (
    <>
      <div className="pointer-events-none fixed right-3 top-[68px] z-40 rounded-lg border border-primary/40 bg-background/95 px-3 py-2 text-xs font-semibold text-primary shadow-lg backdrop-blur sm:right-5">
        Student preview <span className="font-normal text-muted-foreground">- drafts included</span>
      </div>
      <LessonWorkspace course={course} initialLessonSlug={initialLessonSlug} locale={locale} previewMode />
    </>
  );
}

