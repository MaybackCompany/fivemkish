import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUIZ_PASS_PERCENTAGE,
  hasReadyQuizJson,
  parseQuizJson,
  requiredCorrectAnswers,
} from "@/lib/classroom-forge/quiz";

const questions = [
  { id: "q1", q: "Prompt", choices: ["A", "B"], correct: 1 },
  { id: "q2", q: "Second", choices: ["A", "B"], correct: 0 },
];

describe("classroom quiz contract", () => {
  it("uses a visible 70 percent default", () => {
    const quiz = parseQuizJson(JSON.stringify({ questions }));
    expect(quiz?.passPercentage).toBe(DEFAULT_QUIZ_PASS_PERCENTAGE);
    expect(quiz && requiredCorrectAnswers(quiz)).toBe(2);
  });

  it("normalizes legacy correct-count thresholds without dropping quizzes", () => {
    const quiz = parseQuizJson(JSON.stringify({ passThreshold: 1, questions }));
    expect(quiz?.passPercentage).toBe(50);
    expect(quiz && requiredCorrectAnswers(quiz)).toBe(1);
  });

  it("accepts percentages from zero through one hundred", () => {
    expect(requiredCorrectAnswers(parseQuizJson(JSON.stringify({ passPercentage: 0, questions }))!)).toBe(0);
    expect(requiredCorrectAnswers(parseQuizJson(JSON.stringify({ passPercentage: 100, questions }))!)).toBe(2);
  });

  it("rejects empty prompts, empty answers, and invalid correct indexes", () => {
    expect(hasReadyQuizJson(JSON.stringify({ questions: [{ ...questions[0], q: "" }] }))).toBe(false);
    expect(hasReadyQuizJson(JSON.stringify({ questions: [{ ...questions[0], choices: ["A", ""] }] }))).toBe(false);
    expect(hasReadyQuizJson(JSON.stringify({ questions: [{ ...questions[0], correct: 2 }] }))).toBe(false);
  });
});

