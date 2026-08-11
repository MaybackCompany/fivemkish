import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { canAccessCourseSync, getGrantedCourseIds, isAdminSession } from "@/lib/access-control";
import { checkRateLimit } from "@/lib/rate-limit";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import { parseQuizJson, requiredCorrectAnswers } from "@/lib/classroom-forge/quiz";

const submissionSchema = z.object({
  answers: z.record(z.string().min(1), z.number().int().min(0)),
});

async function loadGatedQuiz(lessonId: string, preview: boolean) {
  const session = await getSession();
  if (!session?.user?.id) {
    return { ok: false, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  }

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      published: true,
      quizJson: true,
      module: { select: { course: { select: { id: true, permissionLevel: true, published: true } } } },
    },
  });
  const course = lesson?.module?.course;
  if (!lesson || !course) {
    return { ok: false, error: NextResponse.json({ error: "Lesson not found" }, { status: 404 }) } as const;
  }

  const canAuthor = await isClassroomAdmin(session);
  if (preview) {
    if (!canAuthor) return { ok: false, error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) } as const;
  } else {
    // The student endpoint never serves draft lessons or unpublished courses,
    // including to an author. Draft preview uses the explicit Kishi-only mode.
    if (!course.published || !lesson.published) {
      return { ok: false, error: NextResponse.json({ error: "Lesson not found" }, { status: 404 }) } as const;
    }
    const isAdmin = await isAdminSession(session);
    const grantedCourseIds = await getGrantedCourseIds(session.user.id);
    if (!canAccessCourseSync(session, course, isAdmin || canAuthor, grantedCourseIds)) {
      return { ok: false, error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) } as const;
    }
  }

  const quiz = parseQuizJson(lesson.quizJson);
  if (!quiz) {
    return { ok: false, error: NextResponse.json({ error: "No quiz for this lesson" }, { status: 404 }) } as const;
  }
  return { ok: true, session, quiz } as const;
}

// GET returns student-safe questions only. The answer key and explanations are
// intentionally absent until a complete submission has been graded.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const preview = req.nextUrl.searchParams.get("preview") === "1";
  const gated = await loadGatedQuiz(id, preview);
  if (!gated.ok) return gated.error;

  return NextResponse.json({
    passPercentage: gated.quiz.passPercentage,
    questions: gated.quiz.questions.map((question) => ({
      id: question.id,
      q: question.q,
      choices: question.choices,
    })),
  });
}

// POST grades a complete attempt server-side. There is deliberately no
// per-question correctness endpoint: repeated calls to that shape were an
// answer oracle before final submission.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const preview = req.nextUrl.searchParams.get("preview") === "1";
  const gated = await loadGatedQuiz(id, preview);
  if (!gated.ok) return gated.error;
  const { session, quiz } = gated;

  const rate = checkRateLimit(`classroom-quiz:${session.user.id}:${id}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const parsed = submissionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Submit one answer for every question." }, { status: 400 });

  const answers = parsed.data.answers;
  const complete = quiz.questions.every((question) => {
    const answer = answers[question.id];
    return Number.isInteger(answer) && answer >= 0 && answer < question.choices.length;
  });
  if (!complete || Object.keys(answers).some((id) => !quiz.questions.some((question) => question.id === id))) {
    return NextResponse.json({ error: "Submit one valid answer for every question." }, { status: 400 });
  }

  const perQuestion = quiz.questions.map((question) => ({
    id: question.id,
    correct: question.correct,
    chosen: answers[question.id],
    explanation: question.explanation ?? null,
  }));
  const score = perQuestion.filter((question) => question.chosen === question.correct).length;
  const requiredCorrect = requiredCorrectAnswers(quiz);
  const passed = score >= requiredCorrect;

  if (!preview) {
    const userId = session.user.id;
    const existing = await db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: id } },
    });
    await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId: id } },
      create: {
        userId,
        lessonId: id,
        quizBestScore: score,
        quizAttempts: 1,
        completed: passed,
        completedAt: passed ? new Date() : null,
      },
      update: {
        quizBestScore: Math.max(existing?.quizBestScore ?? 0, score),
        quizAttempts: { increment: 1 },
        ...(passed ? { completed: true, completedAt: existing?.completedAt ?? new Date() } : {}),
      },
    });
  }

  return NextResponse.json({
    score,
    total: quiz.questions.length,
    passPercentage: quiz.passPercentage,
    requiredCorrect,
    passed,
    perQuestion,
  });
}

