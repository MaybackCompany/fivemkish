import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";

const schema = z.object({
  courseId: z.string().min(1),
  archived: z.boolean(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rate = checkRateLimit(`classroom-admin:courses:archive:${session.user.id}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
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
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  try {
    const course = await db.course.update({
      where: { id: parsed.data.courseId },
      data: parsed.data.archived
        ? { archivedAt: new Date(), published: false }
        : { archivedAt: null },
    });
    await recordClassroomAudit(
      session.user.id,
      parsed.data.archived ? "course.archive" : "course.restore",
      "course",
      course.id,
    );
    return NextResponse.json(course);
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2025"
    ) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Archive update failed" }, { status: 500 });
  }
}

