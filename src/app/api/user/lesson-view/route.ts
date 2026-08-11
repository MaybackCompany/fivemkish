import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { canAccessCourse } from "@/lib/access-control";

export const dynamic = "force-dynamic";

// Stamp lastViewedAt when a member opens a lesson, so the dashboard can offer
// "continue where you left off". Idempotent upsert; never blocks the viewer.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { lessonId?: string } | null;
  const lessonId = body?.lessonId;
  if (!lessonId) return NextResponse.json({ ok: false }, { status: 400 });

  // Confirm the lesson is published and belongs to a course this account may
  // consume. Merely knowing a lesson id must never create progress for paid or
  // draft content.
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      published: true,
      module: { select: { course: { select: { id: true, published: true, permissionLevel: true } } } },
    },
  });
  if (!lesson?.published) return NextResponse.json({ ok: false }, { status: 404 });
  if (!(await canAccessCourse(session, lesson.module.course))) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const now = new Date();
  const where = { userId_lessonId: { userId: session.user.id, lessonId } };
  const updated = await db.lessonProgress.updateMany({
    where: { userId: session.user.id, lessonId },
    data: { lastViewedAt: now },
  });
  if (updated.count === 0) {
    try {
      await db.lessonProgress.create({
        data: { userId: session.user.id, lessonId, lastViewedAt: now },
      });
    } catch (error: unknown) {
      // Two client effects can race on first view. The unique pair makes the
      // loser safe to retry as an update instead of leaking an intermittent 500.
      if (!(error && typeof error === "object" && "code" in error && (error as { code: string }).code === "P2002")) {
        throw error;
      }
      await db.lessonProgress.update({ where, data: { lastViewedAt: now } });
    }
  }
  return NextResponse.json({ ok: true });
}

