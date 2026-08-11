import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/user/saved — the member's bookmarked lessons (with course link).
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const saved = await db.savedLesson.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      lessonId: true,
      createdAt: true,
      lesson: {
        select: {
          title: true,
          module: { select: { title: true, course: { select: { slug: true, title: true } } } },
        },
      },
    },
  });

  return NextResponse.json({
    saved: saved.map((s) => ({
      lessonId: s.lessonId,
      lessonTitle: s.lesson.title,
      moduleTitle: s.lesson.module.title,
      courseSlug: s.lesson.module.course.slug,
      courseTitle: s.lesson.module.course.title,
      savedAt: s.createdAt.toISOString(),
    })),
  });
}

// POST /api/user/saved — toggle a bookmark. { lessonId } -> { saved: boolean }.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { lessonId?: string } | null;
  const lessonId = body?.lessonId;
  if (!lessonId) return NextResponse.json({ error: "Missing lessonId" }, { status: 400 });

  const existing = await db.savedLesson.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    select: { id: true },
  });

  if (existing) {
    await db.savedLesson.delete({ where: { id: existing.id } });
    return NextResponse.json({ saved: false });
  }

  // Confirm the lesson exists before creating.
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, select: { id: true } });
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  await db.savedLesson.create({ data: { userId: session.user.id, lessonId } });
  return NextResponse.json({ saved: true });
}

