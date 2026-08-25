import "server-only";

import { cache } from "react";
import type { Course } from "@/app/[locale]/classroom/[slug]/course-viewer/types";
import { db } from "@/lib/db";
import { hasReadyQuizJson } from "@/lib/classroom-forge/quiz";

const loadCourseRecord = cache((slug: string) =>
  db.course.findUnique({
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
      indexable: true,
      archivedAt: true,
      kind: true,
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
              quizJson: true,
            },
          },
        },
      },
    },
  }),
);

export async function loadClassroomCourseRecord(slug: string) {
  return loadCourseRecord(slug);
}

export async function loadStudentCourse(
  slug: string,
  userId?: string,
): Promise<Course | null> {
  const record = await loadCourseRecord(slug);
  if (!record || !record.published || record.archivedAt) return null;

  const lessonIds = record.modules.flatMap((module) =>
    module.lessons.map((lesson) => lesson.id),
  );
  const progress = userId && lessonIds.length
    ? await db.lessonProgress.findMany({
        where: { userId, lessonId: { in: lessonIds } },
        select: { lessonId: true, completed: true, completedAt: true },
      })
    : [];
  const progressByLesson = new Map(progress.map((item) => [item.lessonId, item]));

  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    description: record.description,
    published: record.published,
    kind: record.kind,
    modules: record.modules.map((module) => ({
      id: module.id,
      title: module.title,
      position: module.position,
      lessons: module.lessons.map(({ quizJson, ...lesson }) => {
        const lessonProgress = progressByLesson.get(lesson.id);
        return {
          ...lesson,
          completed: lessonProgress?.completed ?? false,
          completedAt: lessonProgress?.completedAt?.toISOString() ?? null,
          hasQuiz: hasReadyQuizJson(quizJson),
        };
      }),
    })),
  };
}
