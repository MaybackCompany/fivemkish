import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";
import { courseHasUsableThumbnail } from "@/lib/classroom-forge/thumbnail";

const schema = z.object({
  courseId: z.string().min(1),
  published: z.boolean(),
});

// POST /api/classroom/admin/courses/publish — publish/unpublish a course.
// Publishing REQUIRES a resolvable thumbnail (course cover or a lesson media
// thumbnail per the resolve order); otherwise it is rejected 400.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rl = checkRateLimit(`classroom-admin:courses:publish:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { courseId, published } = parsed.data;

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, archivedAt: true },
  });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  if (published && course.archivedAt) {
    return NextResponse.json(
      { error: "Restore this course before publishing it." },
      { status: 409 },
    );
  }

  // Publish gate: a usable thumbnail must exist before a course goes live.
  if (published && !(await courseHasUsableThumbnail(courseId))) {
    return NextResponse.json(
      { error: "A usable thumbnail is required before publishing this course." },
      { status: 400 },
    );
  }

  const updated = await db.course.update({ where: { id: courseId }, data: { published } });
  await recordClassroomAudit(
    session.user.id,
    published ? "course.publish" : "course.unpublish",
    "course",
    courseId,
  );
  return NextResponse.json(updated);
}
