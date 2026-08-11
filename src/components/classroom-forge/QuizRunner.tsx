"use client";

// Ports the student quiz flow from the quasar-next-classroom reference
// (classroom-app.tsx quizView, source lines ~688-716: one-question-at-a-time
// with a progress bar, then a scored results screen with tiered feedback and
// retry) onto the REAL server-graded contract at `/api/lessons/[id]/quiz`.
//
// Unlike the reference (which grades locally against a client-held `correct`
// index), this component never sees or infers an answer key: `GET` returns
// questions stripped of `correct`/`explanation`, and only the `POST` response
// (server-graded) supplies `perQuestion[].correct`/`chosen`/`explanation`.
// Per-step feedback exposes only correct/incorrect; the answer key and
// explanations arrive only with the final scored response.

import { useCallback, useEffect, useState, type ReactElement } from "react";
import { Check, ChevronLeft, ChevronRight, CircleHelp, Loader2, RotateCcw, TriangleAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/** One quiz question as returned by `GET /api/lessons/[id]/quiz` — answer key withheld. */
export interface QuizQuestion {
  id: string;
  q: string;
  choices: string[];
}

/** Per-question grading detail returned by `POST /api/lessons/[id]/quiz`. */
export interface QuizPerQuestionResult {
  id: string;
  correct: number;
  chosen: number | null;
  explanation: string | null;
}

/** The full grade returned by the submit endpoint. */
export interface QuizResult {
  score: number;
  total: number;
  passPercentage: number;
  requiredCorrect: number;
  passed: boolean;
  perQuestion: QuizPerQuestionResult[];
}

interface QuizLoadResponse {
  passPercentage: number;
  questions: QuizQuestion[];
}

export interface QuizRunnerProps {
  lessonId: string;
  previewMode?: boolean;
  onPassed?: () => void;
}

type LoadPhase = "loading" | "error" | "empty" | "quiz";

/**
 * Server-graded, per-lesson quiz runner: one question at a time with a
 * progress bar, then a scored results screen (score, pass/fail, per-question
 * correctness + explanation) with a retry. Loading/error/empty/in-progress/
 * submitting/results are all distinct render states.
 */
export function QuizRunner({ lessonId, previewMode = false, onPassed }: QuizRunnerProps): ReactElement {
  const [phase, setPhase] = useState<LoadPhase>("loading");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loadToken, setLoadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setPhase("loading");
    setQuestions([]);
    setCurrentIndex(0);
    setAnswers({});
    setResult(null);
    setSubmitError(null);

    fetch(`/api/lessons/${encodeURIComponent(lessonId)}/quiz${previewMode ? "?preview=1" : ""}`, {
      signal: controller.signal,
      credentials: "same-origin",
    })
      .then((res) => {
        // The route returns 404 for both "lesson not found" and "no quiz for
        // this lesson" — a caller here already has lesson access, so 404 is
        // read as the documented "no quiz" case, not an error to retry.
        if (res.status === 404) {
          setPhase("empty");
          return null;
        }
        if (!res.ok) throw new Error(`quiz fetch failed (${res.status})`);
        return res.json() as Promise<QuizLoadResponse>;
      })
      .then((data) => {
        if (!data) return;
        setQuestions(data.questions);
        setPhase("quiz");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setPhase("error");
      });

    return () => controller.abort();
  }, [lessonId, loadToken, previewMode]);

  const retryLoad = useCallback(() => setLoadToken((token) => token + 1), []);

  const total = questions.length;
  const currentQuestion = questions[currentIndex];
  const isLast = currentIndex === total - 1;
  const currentAnswered = currentQuestion ? typeof answers[currentQuestion.id] === "number" : false;
  const allAnswered = total > 0 && questions.every((q) => typeof answers[q.id] === "number");

  async function submitQuiz() {
    if (!allAnswered || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}/quiz${previewMode ? "?preview=1" : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ answers }),
      });
      if (!res.ok) throw new Error(`quiz submit failed (${res.status})`);
      const data = (await res.json()) as QuizResult;
      setResult(data);
      if (data.passed) onPassed?.();
    } catch {
      setSubmitError("Could not submit your answers. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function retryQuiz() {
    setCurrentIndex(0);
    setAnswers({});
    setResult(null);
    setSubmitError(null);
  }

  if (phase === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground" aria-busy="true" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading quiz…
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center" role="alert">
        <TriangleAlert className="size-7 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">Could not load the quiz</h2>
        <p className="max-w-sm text-sm text-muted-foreground">Something went wrong reaching the classroom. Try again.</p>
        <Button variant="outline" onClick={retryLoad}>
          <RotateCcw className="size-4" aria-hidden />
          Try again
        </Button>
      </div>
    );
  }

  if (phase === "empty") {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
        <CircleHelp className="size-7 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">No quiz for this lesson</h2>
        <p className="max-w-sm text-sm text-muted-foreground">This lesson does not have a knowledge check.</p>
      </div>
    );
  }

  if (result) {
    const perQuestionById = new Map(result.perQuestion.map((p) => [p.id, p]));
    const feedback =
      result.score === result.total
        ? "Perfect score. You're ready for the next lesson."
        : result.passed
          ? "Nice work. You passed the quiz."
          : "Not quite there yet. Review the explanations below and try again.";

    return (
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">Quiz results</h2>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-sm font-semibold",
              result.passed ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            {result.score}/{result.total} correct
          </span>
        </div>

        <p className="mb-6 text-sm leading-6 text-muted-foreground" aria-live="polite" role="status">
          {feedback} Passing score: {result.passPercentage}% ({result.requiredCorrect} of {result.total} correct).
        </p>

        <div className="flex flex-col gap-4">
          {questions.map((question, qi) => {
            const verdict = perQuestionById.get(question.id);
            return (
              <Card key={question.id}>
                <CardContent>
                  <p className="mb-3 text-sm font-semibold text-foreground">
                    <span className="text-primary">Q{qi + 1}. </span>
                    {question.q}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {question.choices.map((choice, ci) => {
                      const isCorrect = verdict ? ci === verdict.correct : false;
                      const isChosenWrong = verdict ? ci === verdict.chosen && ci !== verdict.correct : false;
                      return (
                        <li
                          key={ci}
                          className={cn(
                            "flex items-center gap-2 rounded-lg border p-2.5 text-sm",
                            isCorrect
                              ? "border-success bg-success/10 text-success"
                              : isChosenWrong
                                ? "border-destructive bg-destructive/10 text-destructive"
                                : "border-border bg-muted text-foreground",
                          )}
                        >
                          <span className="flex-1">{choice}</span>
                          {isCorrect ? <Check className="size-4 shrink-0" aria-label="Correct answer" /> : null}
                          {isChosenWrong ? <X className="size-4 shrink-0" aria-label="Your answer (incorrect)" /> : null}
                        </li>
                      );
                    })}
                  </ul>
                  {verdict?.explanation ? (
                    <p className="mt-3 rounded-lg border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">Why: </span>
                      {verdict.explanation}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Button variant="outline" className="mt-5" onClick={retryQuiz}>
          <RotateCcw className="size-4" aria-hidden />
          Retry quiz
        </Button>
      </div>
    );
  }

  if (!currentQuestion) {
    // total === 0 despite phase "quiz" would be a malformed response; treat as empty.
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
        <CircleHelp className="size-7 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">No quiz for this lesson</h2>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
        <span className="uppercase tracking-wide text-primary">Test your knowledge</span>
        <span className="text-muted-foreground">
          Question {currentIndex + 1} of {total}
        </span>
      </div>
      <Progress
        value={((currentIndex + 1) / total) * 100}
        aria-label={`Question ${currentIndex + 1} of ${total}`}
        className="mb-6"
      />

      <Card>
        <CardContent>
          <fieldset>
            <legend className="mb-4 text-base font-semibold leading-snug text-foreground">
              <span className="text-primary">Q{currentIndex + 1}. </span>
              {currentQuestion.q}
            </legend>
            <div className="flex flex-col gap-2.5">
              {currentQuestion.choices.map((choice, ci) => {
                const selected = answers[currentQuestion.id] === ci;
                return (
                  <label
                    key={ci}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors duration-150",
                      selected
                            ? "border-primary bg-primary/10"
                            : "border-border bg-muted hover:bg-muted/70",
                    )}
                  >
                    <input
                      type="radio"
                      name={`quiz-${lessonId}-${currentQuestion.id}`}
                      checked={selected}
                      onChange={() => setAnswers((previous) => ({ ...previous, [currentQuestion.id]: ci }))}
                      disabled={submitting}
                      className="size-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <span className="flex-1 text-foreground">{choice}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      {submitError ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {submitError}
        </p>
      ) : null}

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
          disabled={currentIndex === 0 || submitting}
        >
          <ChevronLeft className="size-4" aria-hidden />
          Back
        </Button>

        {isLast ? (
          <Button onClick={submitQuiz} disabled={!allAnswered || submitting}>
            {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {submitting ? "Submitting…" : "Submit answers"}
          </Button>
        ) : (
          <Button onClick={() => setCurrentIndex((index) => Math.min(total - 1, index + 1))} disabled={!currentAnswered}>
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}

