import { db } from "@/lib/db";
import type { ToolAudience } from "@/lib/tools-config";

// The two QU written paths, in display order, with the audience they map to in
// the Tools section. Slugs are the live Course.slug values (kind="written").
export interface LibraryPathConfig {
  slug: string;
  /** Mono eyebrow + section identity */
  eyebrow: string;
  title: string;
  blurb: string;
  /** Track labels shown as a chip, e.g. "Track A" */
  track: string;
  /** Which Tools audience to surface alongside this path */
  toolAudience: ToolAudience;
}

export const LIBRARY_PATHS: readonly LibraryPathConfig[] = [
  {
    slug: "qu-server-creator",
    eyebrow: "Path A",
    title: "Server Creator",
    blurb:
      "Stand up a server from zero, operate it, and grow it. No code required.",
    track: "Track A",
    toolAudience: "server_owner",
  },
  {
    slug: "qu-script-creator",
    eyebrow: "Path B + C",
    title: "Script Creator",
    blurb:
      "Learn Lua, build your first resource, and ship production-grade scripts.",
    track: "Tracks B + C",
    toolAudience: "developer",
  },
] as const;

export interface LibraryLesson {
  id: string;
  title: string;
  slug: string | null;
  completed: boolean;
}

export interface LibraryModule {
  id: string;
  title: string;
  lessons: LibraryLesson[];
}

export interface LibraryPath extends LibraryPathConfig {
  courseId: string;
  courseTitle: string;
  permissionLevel: number;
  modules: LibraryModule[];
  totalLessons: number;
  completedLessons: number;
}

/**
 * Fetch the configured written paths with their modules, lessons, and the
 * given user's per-lesson completion. Paths that don't exist in the DB are
 * skipped. Pass userId=null for signed-out / no-progress rendering.
 */
export async function getLibraryPaths(
  userId: string | null,
): Promise<LibraryPath[]> {
  const slugs = LIBRARY_PATHS.map((p) => p.slug);

  const courses = await db.course.findMany({
    where: { slug: { in: slugs }, kind: "written" },
    select: {
      id: true,
      slug: true,
      title: true,
      permissionLevel: true,
      modules: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          lessons: {
            orderBy: { position: "asc" },
            select: { id: true, title: true, slug: true },
          },
        },
      },
    },
  });

  const courseBySlug = new Map(courses.map((c) => [c.slug, c]));

  // One progress query for every lesson across both paths.
  const lessonIds = courses.flatMap((c) =>
    c.modules.flatMap((m) => m.lessons.map((l) => l.id)),
  );
  const completedIds = new Set<string>();
  if (userId && lessonIds.length > 0) {
    const progress = await db.lessonProgress.findMany({
      where: { userId, lessonId: { in: lessonIds }, completed: true },
      select: { lessonId: true },
    });
    for (const p of progress) completedIds.add(p.lessonId);
  }

  const paths: LibraryPath[] = [];
  for (const config of LIBRARY_PATHS) {
    const course = courseBySlug.get(config.slug);
    if (!course) continue;

    let totalLessons = 0;
    let completedLessons = 0;
    const modules: LibraryModule[] = course.modules.map((m) => ({
      id: m.id,
      title: m.title,
      lessons: m.lessons.map((l) => {
        const completed = completedIds.has(l.id);
        totalLessons += 1;
        if (completed) completedLessons += 1;
        return { id: l.id, title: l.title, slug: l.slug, completed };
      }),
    }));

    paths.push({
      ...config,
      courseId: course.id,
      courseTitle: course.title,
      permissionLevel: course.permissionLevel,
      modules,
      totalLessons,
      completedLessons,
    });
  }

  return paths;
}

