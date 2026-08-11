import { redirect } from "next/navigation";
import { localizedPath } from "@/lib/member-navigation";
import { getLessonLookup } from "@/lib/curriculum";
import { db } from "@/lib/db";

// The old written-guides Library is retired in favour of the FiveM School
// (/school). A legacy /lessons/<slug> link redirects to the matching School
// written lesson when the slug exists in the curriculum, otherwise to the
// School home. The Classroom (videos) route is separate and untouched.
export default async function LibraryCoursePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const classroomLesson = await db.lesson.findFirst({
    where: { slug },
    select: { module: { select: { course: { select: { slug: true } } } } },
  });
  if (classroomLesson) {
    redirect(
      localizedPath(
        locale,
        `/classroom/${encodeURIComponent(classroomLesson.module.course.slug)}?lesson=${encodeURIComponent(slug)}`,
      ),
    );
  }
  const target = getLessonLookup(slug)
    ? `/school/lessons/${slug}`
    : "/school";
  redirect(localizedPath(locale, target));
}

