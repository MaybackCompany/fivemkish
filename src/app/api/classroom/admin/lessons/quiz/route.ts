import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";
import { parseQuizJson, quizInputSchema } from "@/lib/classroom-forge/quiz";

// The quiz builder is the ONLY writer of `correct` (the answer key). Kishi-gated
// like every other classroom mutation; the answer key is never accepted anywhere
// on the student grading path.
const schema = z.object({
  lessonId: z.string().min(1),
  quiz: quizInputSchema,
});

// GET /api/classroom/admin/lessons/quiz?lessonId=... — load the FULL quiz
// (INCLUDING the `correct` answer key + explanations) for the admin builder.
// Kishi-gated exactly like the PUT: the answer key is returned ONLY to a
// classroom admin, never on any student-facing path.
export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rl = checkRateLimit(`classroom-admin:lessons:quiz:get:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  const lessonId = new URL(req.url).searchParams.get("lessonId");
  if (!lessonId) return NextResponse.json({ error: "lessonId is required" }, { status: 400 });

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, quizJson: true },
  });
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  return NextResponse.json({ quiz: parseQuizJson(lesson.quizJson) });
}

// PUT /api/classroom/admin/lessons/quiz — write the full quiz to Lesson.quizJson.
export async function PUT(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rl = checkRateLimit(`classroom-admin:lessons:quiz:${session.user.id}`, 60, 60_000);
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
  const { lessonId, quiz } = parsed.data;

  try {
    const lesson = await db.lesson.update({
      where: { id: lessonId },
      data: { quizJson: JSON.stringify(quiz) },
      select: { id: true },
    });
    await recordClassroomAudit(session.user.id, "lesson.quiz", "lesson", lesson.id, {
      questions: quiz.questions.length,
    });
    return NextResponse.json({ success: true, lessonId: lesson.id });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Quiz save failed" }, { status: 500 });
  }
}

