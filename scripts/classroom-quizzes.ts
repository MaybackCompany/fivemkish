/**
 * Per-lesson quizzes for the classroom migration, keyed by the EXACT original
 * Discord thread title (same keys as classroom-content*.ts). Shape matches
 * Lesson.quizJson / QuizTab: { passThreshold, questions:[{id,q,choices,correct}] }
 * where `correct` is the index into `choices` and `passThreshold` is the number
 * of correct answers required to pass. Authored from each lesson's guide.
 * Populated by scripts/classroom-quizzes.data.json (assembled from authoring).
 */
import { readFileSync } from "node:fs";

export interface QuizQuestion {
  id: string;
  q: string;
  choices: string[];
  correct: number;
  explanation: string; // one-line rationale shown after grading (teach feedback loop)
}
export interface Quiz {
  passThreshold: number;
  questions: QuizQuestion[];
}

export const QUIZZES: Record<string, Quiz> = JSON.parse(
  readFileSync("scripts/classroom-quizzes.data.json", "utf8"),
);

