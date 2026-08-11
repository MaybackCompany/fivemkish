import { z } from "zod";

export const DEFAULT_QUIZ_PASS_PERCENTAGE = 70;

export const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    q: z.string().trim().min(1).max(2000),
    choices: z.array(z.string().trim().min(1).max(1000)).min(2).max(10),
    correct: z.number().int().min(0),
    explanation: z.string().trim().max(4000).optional(),
  })
  .refine((question) => question.correct < question.choices.length, {
    message: "Select exactly one valid correct answer.",
    path: ["correct"],
  });

export const quizInputSchema = z.object({
  passPercentage: z.number().int().min(0).max(100).default(DEFAULT_QUIZ_PASS_PERCENTAGE),
  questions: z.array(quizQuestionSchema).min(1).max(100),
});

export type QuizQuestionData = z.infer<typeof quizQuestionSchema>;
export type QuizData = z.infer<typeof quizInputSchema>;

/**
 * Validate stored quiz JSON and normalize the legacy `passThreshold` correct-
 * answer count into the current percentage contract. Invalid or incomplete
 * quiz blobs are not ready and return null.
 */
export function parseQuizJson(raw: string | null | undefined): QuizData | null {
  if (!raw?.trim()) return null;
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const record = input as Record<string, unknown>;
  const questions = Array.isArray(record.questions) ? record.questions : [];
  let passPercentage = record.passPercentage;
  if (passPercentage === undefined && typeof record.passThreshold === "number" && questions.length > 0) {
    passPercentage = Math.ceil((record.passThreshold / questions.length) * 100);
  }

  const parsed = quizInputSchema.safeParse({
    questions,
    passPercentage: passPercentage ?? DEFAULT_QUIZ_PASS_PERCENTAGE,
  });
  return parsed.success ? parsed.data : null;
}

export function hasReadyQuizJson(raw: string | null | undefined): boolean {
  return parseQuizJson(raw) !== null;
}

export function requiredCorrectAnswers(quiz: QuizData): number {
  if (quiz.passPercentage === 0) return 0;
  return Math.ceil((quiz.questions.length * quiz.passPercentage) / 100);
}

