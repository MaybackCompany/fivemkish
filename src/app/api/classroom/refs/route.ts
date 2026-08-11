import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession } from "@/lib/access-control";

export const dynamic = "force-dynamic";

/**
 * Read-only reference catalog for the lesson-editor reference picker (the "/"
 * slash command and the "Add reference" modal). Any signed-in member may read
 * it — it returns titles + slugs only, never gated body content. Admins also
 * see unpublished courses so they can cross-reference drafts while authoring.
 *
 * Shape:
 *   {
 *     courses:   [{ slug, title, kind }],
 *     lessons:   [{ courseSlug, lessonSlug, title }],
 *     resources: [{ slug, title }],
 *   }
 */
export interface RefsCourse {
  slug: string;
  title: string;
  kind: string;
}

export interface RefsLesson {
  courseSlug: string;
  lessonSlug: string;
  title: string;
}

export interface RefsResource {
  slug: string;
  title: string;
}

export interface RefsResponse {
  courses: RefsCourse[];
  lessons: RefsLesson[];
  resources: RefsResource[];
}

export async function GET(): Promise<NextResponse> {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = await isAdminSession(session);

  const courseRows = await db.course.findMany({
    where: isAdmin ? {} : { published: true, hidden: false },
    orderBy: { position: "asc" },
    select: {
      slug: true,
      title: true,
      kind: true,
      modules: {
        orderBy: { position: "asc" },
        select: {
          lessons: {
            orderBy: { position: "asc" },
            select: { id: true, slug: true, title: true },
          },
        },
      },
    },
  });

  const courses: RefsCourse[] = courseRows.map((c) => ({
    slug: c.slug,
    title: c.title,
    kind: c.kind,
  }));

  // A lesson is addressable when it has a stable source slug (?lesson=<slug>).
  // Fall back to the lesson id so freshly authored lessons are still linkable.
  const lessons: RefsLesson[] = courseRows.flatMap((c) =>
    c.modules.flatMap((m) =>
      m.lessons.map((l) => ({
        courseSlug: c.slug,
        lessonSlug: l.slug ?? l.id,
        title: l.title,
      }))
    )
  );

  const resourceRows = await db.resource.findMany({
    where: isAdmin ? {} : { published: true },
    orderBy: { position: "asc" },
    select: { slug: true, title: true },
  });
  const resources: RefsResource[] = resourceRows.map((r) => ({
    slug: r.slug,
    title: r.title,
  }));

  const payload: RefsResponse = { courses, lessons, resources };
  return NextResponse.json(payload);
}

