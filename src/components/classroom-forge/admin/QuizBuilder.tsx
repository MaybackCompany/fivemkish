"use client";

import { useCallback, useEffect, useState, type ReactElement } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Textarea } from "./fields";
import {
  adminErrorMessage,
  fetchLessonQuiz,
  saveLessonQuiz,
  type QuizInput,
  type QuizQuestionInput,
} from "@/lib/classroom-forge/admin-api";
import { DEFAULT_QUIZ_PASS_PERCENTAGE } from "@/lib/classroom-forge/quiz";

const DEFAULT_CHOICE_COUNT = 4;
const MIN_CHOICE_COUNT = 2;
const MAX_CHOICE_COUNT = 10;

type BuilderState = "loading" | "ready" | "saving" | "saved" | "error";
type Confirmation = { kind: "close" } | { kind: "question"; index: number } | null;

interface Draft {
  passPercentage: string;
  questions: QuizQuestionInput[];
}

interface QuestionErrors {
  prompt?: string;
  answers?: Record<number, string>;
  correct?: string;
}

interface ValidationErrors {
  form?: string;
  passPercentage?: string;
  questions: Record<string, QuestionErrors>;
}

export interface QuizBuilderProps {
  lessonId: string;
  lessonTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (hasQuiz: boolean) => void;
}

function newQuestion(): QuizQuestionInput {
  return {
    id: crypto.randomUUID(),
    q: "",
    choices: Array.from({ length: DEFAULT_CHOICE_COUNT }, () => ""),
    correct: 0,
    explanation: "",
  };
}

function toDraft(quiz: QuizInput | null): Draft {
  if (!quiz || quiz.questions.length === 0) {
    return { passPercentage: String(DEFAULT_QUIZ_PASS_PERCENTAGE), questions: [newQuestion()] };
  }
  return {
    passPercentage: String(quiz.passPercentage),
    questions: quiz.questions.map((question) => {
      const choices = [...question.choices];
      while (choices.length < MIN_CHOICE_COUNT) choices.push("");
      return {
        ...question,
        id: question.id || crypto.randomUUID(),
        choices,
        correct: Math.min(Math.max(question.correct, 0), choices.length - 1),
        explanation: question.explanation ?? "",
      };
    }),
  };
}

function validate(draft: Draft): ValidationErrors {
  const errors: ValidationErrors = { questions: {} };
  if (draft.questions.length === 0) errors.form = "Add at least one question.";

  draft.questions.forEach((question) => {
    const questionErrors: QuestionErrors = {};
    if (!question.q.trim()) questionErrors.prompt = "Enter a question prompt.";
    if (question.choices.length < MIN_CHOICE_COUNT) {
      questionErrors.correct = "Add at least two answers.";
    }
    const answerErrors: Record<number, string> = {};
    question.choices.forEach((choice, index) => {
      if (!choice.trim()) answerErrors[index] = "Answer text is required.";
    });
    if (Object.keys(answerErrors).length > 0) questionErrors.answers = answerErrors;
    if (!Number.isInteger(question.correct) || question.correct < 0 || question.correct >= question.choices.length) {
      questionErrors.correct = "Select exactly one correct answer.";
    }
    if (Object.keys(questionErrors).length > 0) errors.questions[question.id] = questionErrors;
  });

  const percentage = Number(draft.passPercentage);
  if (!Number.isInteger(percentage) || percentage < 0 || percentage > 100) {
    errors.passPercentage = "Pass percentage must be a whole number from 0 to 100.";
  }
  return errors;
}

function hasValidationErrors(errors: ValidationErrors): boolean {
  return Boolean(errors.form || errors.passPercentage || Object.keys(errors.questions).length > 0);
}

export function QuizBuilder({ lessonId, lessonTitle, open, onOpenChange, onSaved }: QuizBuilderProps): ReactElement {
  const [state, setState] = useState<BuilderState>("loading");
  const [draft, setDraft] = useState<Draft>({ passPercentage: String(DEFAULT_QUIZ_PASS_PERCENTAGE), questions: [] });
  const [serverError, setServerError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({ questions: {} });
  const [dirty, setDirty] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setState("loading");
    setServerError(null);
    setValidationErrors({ questions: {} });
    try {
      setDraft(toDraft(await fetchLessonQuiz(lessonId, signal)));
      setDirty(false);
      setState("ready");
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      setServerError(adminErrorMessage(error, "Failed to load the quiz."));
      setState("error");
    }
  }, [lessonId]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [open, load]);

  function edit(mutate: (previous: Draft) => Draft) {
    setDraft(mutate);
    setDirty(true);
    setServerError(null);
    setValidationErrors({ questions: {} });
    if (state === "saved" || state === "error") setState("ready");
  }

  function setQuestion(index: number, mutate: (question: QuizQuestionInput) => QuizQuestionInput) {
    edit((previous) => ({
      ...previous,
      questions: previous.questions.map((question, questionIndex) => questionIndex === index ? mutate(question) : question),
    }));
  }

  function addQuestion() {
    edit((previous) => ({ ...previous, questions: [...previous.questions, newQuestion()] }));
  }

  function removeQuestion(index: number) {
    edit((previous) => ({ ...previous, questions: previous.questions.filter((_, questionIndex) => questionIndex !== index) }));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= draft.questions.length) return;
    edit((previous) => {
      const questions = [...previous.questions];
      [questions[index], questions[target]] = [questions[target], questions[index]];
      return { ...previous, questions };
    });
  }

  function addChoice(questionIndex: number) {
    setQuestion(questionIndex, (question) => question.choices.length >= MAX_CHOICE_COUNT
      ? question
      : { ...question, choices: [...question.choices, ""] });
  }

  function removeChoice(questionIndex: number, choiceIndex: number) {
    setQuestion(questionIndex, (question) => {
      if (question.choices.length <= MIN_CHOICE_COUNT) return question;
      const choices = question.choices.filter((_, index) => index !== choiceIndex);
      const correct = question.correct === choiceIndex ? 0 : question.correct > choiceIndex ? question.correct - 1 : question.correct;
      return { ...question, choices, correct };
    });
  }

  function moveChoice(questionIndex: number, choiceIndex: number, direction: -1 | 1) {
    setQuestion(questionIndex, (question) => {
      const target = choiceIndex + direction;
      if (target < 0 || target >= question.choices.length) return question;
      const choices = [...question.choices];
      [choices[choiceIndex], choices[target]] = [choices[target], choices[choiceIndex]];
      const correct = question.correct === choiceIndex ? target : question.correct === target ? choiceIndex : question.correct;
      return { ...question, choices, correct };
    });
  }

  function requestClose() {
    if (state === "saving") return;
    if (dirty) setConfirmation({ kind: "close" });
    else onOpenChange(false);
  }

  async function save() {
    if (state === "saving") return;
    const errors = validate(draft);
    setValidationErrors(errors);
    if (hasValidationErrors(errors)) {
      setState("error");
      const firstQuestion = draft.questions.find((question) => errors.questions[question.id]);
      const targetId = firstQuestion
        ? errors.questions[firstQuestion.id]?.prompt ? `${firstQuestion.id}-q` : `${firstQuestion.id}-c0`
        : errors.passPercentage ? "quiz-pass-percentage" : undefined;
      if (targetId) requestAnimationFrame(() => document.getElementById(targetId)?.focus());
      return;
    }

    const payload: QuizInput = {
      passPercentage: Number(draft.passPercentage),
      questions: draft.questions.map((question) => ({
        id: question.id,
        q: question.q.trim(),
        choices: question.choices.map((choice) => choice.trim()),
        correct: question.correct,
        explanation: question.explanation?.trim() || undefined,
      })),
    };

    setState("saving");
    setServerError(null);
    try {
      await saveLessonQuiz(lessonId, payload);
      setDirty(false);
      setState("saved");
      onSaved(true);
    } catch (error) {
      setServerError(adminErrorMessage(error, "Could not save the quiz."));
      setState("error");
    }
  }

  const saving = state === "saving";

  return (
    <>
      <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) requestClose(); }}>
        <DialogContent data-theme="dark" className="dark !grid max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-4xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-h-[90dvh]">
          <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-14 sm:px-6 sm:py-5">
            <DialogTitle>Quiz builder</DialogTitle>
            <DialogDescription>
              Build the scored knowledge check for &ldquo;{lessonTitle}&rdquo;. Answers stay server-side until submission.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6" data-lenis-prevent>
            {state === "loading" ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground" aria-live="polite">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading quiz
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {validationErrors.form ? <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{validationErrors.form}</p> : null}

                {draft.questions.map((question, questionIndex) => {
                  const errors = validationErrors.questions[question.id] ?? {};
                  return (
                    <section key={question.id} className="rounded-lg border border-border bg-card p-4 sm:p-5" aria-labelledby={`${question.id}-title`}>
                      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
                        <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-sm font-bold text-primary" aria-hidden>{questionIndex + 1}</div>
                        <div className="min-w-0 flex-1">
                          <h3 id={`${question.id}-title`} className="text-sm font-semibold text-foreground">Question {questionIndex + 1}</h3>
                          <p className="text-xs text-muted-foreground">Single choice · one correct answer</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button type="button" variant="ghost" size="icon-lg" className="size-11" disabled={questionIndex === 0} onClick={() => moveQuestion(questionIndex, -1)} aria-label={`Move question ${questionIndex + 1} up`} title="Move question up"><ChevronUp className="size-4" aria-hidden /></Button>
                          <Button type="button" variant="ghost" size="icon-lg" className="size-11" disabled={questionIndex === draft.questions.length - 1} onClick={() => moveQuestion(questionIndex, 1)} aria-label={`Move question ${questionIndex + 1} down`} title="Move question down"><ChevronDown className="size-4" aria-hidden /></Button>
                          <Button type="button" variant="ghost" size="icon-lg" className="size-11 text-destructive hover:text-destructive" disabled={draft.questions.length === 1} onClick={() => setConfirmation({ kind: "question", index: questionIndex })} aria-label={`Delete question ${questionIndex + 1}`} title={draft.questions.length === 1 ? "A quiz needs at least one question" : "Delete question"}><Trash2 className="size-4" aria-hidden /></Button>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col gap-5">
                        <Field label="Prompt" htmlFor={`${question.id}-q`} error={errors.prompt}>
                          <Input id={`${question.id}-q`} value={question.q} onChange={(event) => setQuestion(questionIndex, (current) => ({ ...current, q: event.target.value }))} aria-invalid={Boolean(errors.prompt)} className="h-10" placeholder="What should the student understand?" />
                        </Field>

                        <fieldset>
                          <legend className="mb-3 text-xs font-medium text-foreground">Answer choices</legend>
                          <div className="flex flex-col gap-3">
                            {question.choices.map((choice, choiceIndex) => {
                              const choiceId = `${question.id}-c${choiceIndex}`;
                              const answerError = errors.answers?.[choiceIndex];
                              const correct = question.correct === choiceIndex;
                              return (
                                <div key={choiceId} className="rounded-lg border border-border bg-background p-2.5">
                                  <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[44px_minmax(0,1fr)_auto]">
                                    <label className="grid size-11 cursor-pointer place-items-center rounded-lg border border-border bg-card focus-within:ring-2 focus-within:ring-ring" title="Mark as correct">
                                      <input type="radio" name={`${question.id}-correct`} checked={correct} onChange={() => setQuestion(questionIndex, (current) => ({ ...current, correct: choiceIndex }))} className="sr-only" aria-label={`Mark answer ${choiceIndex + 1} correct`} />
                                      {correct ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <Circle className="size-5 text-muted-foreground" aria-hidden />}
                                    </label>
                                    <div className="min-w-0">
                                      <label htmlFor={choiceId} className="sr-only">Answer {choiceIndex + 1}</label>
                                      <Input id={choiceId} value={choice} onChange={(event) => setQuestion(questionIndex, (current) => ({ ...current, choices: current.choices.map((answer, index) => index === choiceIndex ? event.target.value : answer) }))} aria-invalid={Boolean(answerError)} aria-describedby={answerError ? `${choiceId}-error` : undefined} className="h-10" placeholder={`Answer ${choiceIndex + 1}`} />
                                      {answerError ? <p id={`${choiceId}-error`} className="mt-1 text-xs text-destructive" role="alert">{answerError}</p> : null}
                                    </div>
                                    <div className="col-start-2 flex justify-end gap-1 sm:col-start-auto">
                                      <Button type="button" variant="ghost" size="icon-lg" className="size-11" disabled={choiceIndex === 0} onClick={() => moveChoice(questionIndex, choiceIndex, -1)} aria-label={`Move answer ${choiceIndex + 1} up`} title="Move answer up"><ChevronUp className="size-4" aria-hidden /></Button>
                                      <Button type="button" variant="ghost" size="icon-lg" className="size-11" disabled={choiceIndex === question.choices.length - 1} onClick={() => moveChoice(questionIndex, choiceIndex, 1)} aria-label={`Move answer ${choiceIndex + 1} down`} title="Move answer down"><ChevronDown className="size-4" aria-hidden /></Button>
                                      <Button type="button" variant="ghost" size="icon-lg" className="size-11 text-destructive hover:text-destructive" disabled={question.choices.length <= MIN_CHOICE_COUNT} onClick={() => removeChoice(questionIndex, choiceIndex)} aria-label={`Delete answer ${choiceIndex + 1}`} title="Delete answer"><Trash2 className="size-4" aria-hidden /></Button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {errors.correct ? <p className="mt-2 text-xs text-destructive" role="alert">{errors.correct}</p> : null}
                          <Button type="button" variant="outline" size="sm" className="mt-3" disabled={question.choices.length >= MAX_CHOICE_COUNT} onClick={() => addChoice(questionIndex)}><Plus className="size-4" aria-hidden /> Add answer</Button>
                        </fieldset>

                        <Field label="Explanation (optional)" htmlFor={`${question.id}-exp`} hint="Shown after the completed quiz is graded.">
                          <Textarea id={`${question.id}-exp`} value={question.explanation ?? ""} onChange={(event) => setQuestion(questionIndex, (current) => ({ ...current, explanation: event.target.value }))} rows={3} placeholder="Explain why this answer is correct." />
                        </Field>
                      </div>
                    </section>
                  );
                })}

                <Button type="button" variant="outline" className="min-h-11 self-start" onClick={addQuestion}><Plus className="size-4" aria-hidden /> Add question</Button>

                <section className="rounded-lg border border-primary/30 bg-primary/5 p-4 sm:p-5" aria-labelledby="quiz-settings-title">
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-end">
                    <div>
                      <h3 id="quiz-settings-title" className="text-sm font-semibold text-foreground">Quiz settings</h3>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">The student passes when their score meets this percentage. The default is 70%.</p>
                    </div>
                    <Field label="Pass percentage" htmlFor="quiz-pass-percentage" error={validationErrors.passPercentage}>
                      <div className="relative">
                        <Input id="quiz-pass-percentage" type="number" min={0} max={100} step={1} inputMode="numeric" value={draft.passPercentage} onChange={(event) => edit((previous) => ({ ...previous, passPercentage: event.target.value }))} aria-invalid={Boolean(validationErrors.passPercentage)} className="h-10 pr-9" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                      </div>
                    </Field>
                  </div>
                </section>
              </div>
            )}
          </div>

          <DialogFooter className="shrink-0 items-center gap-3 border-t border-border bg-background px-4 py-3 sm:px-6">
            <div className="me-auto min-h-5 text-xs" aria-live="polite">
              {serverError ? <span className="inline-flex items-center gap-1.5 text-destructive" role="alert"><TriangleAlert className="size-4" aria-hidden /> {serverError}</span> : null}
              {!serverError && dirty ? <span className="text-warning">Unsaved changes</span> : null}
              {!serverError && state === "saved" && !dirty ? <span className="inline-flex items-center gap-1.5 text-success"><CheckCircle2 className="size-4" aria-hidden /> Saved</span> : null}
              {!serverError && state === "ready" && !dirty ? <span className="text-muted-foreground">No unsaved changes</span> : null}
            </div>
            <Button variant="ghost" onClick={requestClose} disabled={saving}>Close</Button>
            <Button type="button" onClick={() => void save()} disabled={saving || state === "loading" || !dirty}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {saving ? "Saving" : "Save quiz"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.kind === "close" ? "Discard quiz changes?" : "Delete this question?"}
        message={confirmation?.kind === "close" ? "Your unsaved quiz changes will be lost." : "This removes the question and its answers from the current draft."}
        confirmLabel={confirmation?.kind === "close" ? "Discard changes" : "Delete question"}
        variant="danger"
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation?.kind === "close") {
            setConfirmation(null);
            onOpenChange(false);
            return;
          }
          if (confirmation?.kind === "question") removeQuestion(confirmation.index);
          setConfirmation(null);
        }}
      />
    </>
  );
}

