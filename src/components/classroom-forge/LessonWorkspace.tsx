"use client";

// classroom-forge/LessonWorkspace.tsx — the lesson workspace orchestrator.
//
// Composes the leaf components (LessonOutline, LessonMedia, FloatingPlayer,
// EmbedPanel, PdfPanel, AttachmentList, QuizRunner, LearningNotes) plus the
// shared block render layer (BlockRenderer/RichBlocks) into a full-parity
// lesson view: media stage on top, then the remaining authored blocks
// (Code/images/embeds/rich QU blocks — Summary/SOP/Transcript are folded into
// the Learning notes grid below), an optional Knowledge-check quiz, and
// downloadable Files. Wired to real progress: ?lesson=<slug> deep-link sync,
// reading-order prev/next, mark-complete, resume recording, and copy-link.
// Receives the `Course` as a prop (parent route gates it).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CircleCheck, Link2, Loader2, Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { localizedPath } from "@/lib/member-navigation";
import { markLessonComplete, recordLessonView } from "@/lib/classroom-forge/progress";
import { buildTranscripts, hasAuthoredBlocks, parseLessonBlocks } from "@/lib/classroom-forge/lesson-content";
import type { ClassroomAttachment } from "@/lib/classroom-forge/types";
import { BlockRenderer } from "@/app/[locale]/classroom/[slug]/course-viewer/BlockRenderer";
import type { ContentBlock, Course, Lesson, Module } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

import { ClassroomForgeShell } from "./ClassroomForgeShell";
import { LessonOutline } from "./LessonOutline";
import { LessonMedia } from "./LessonMedia";
import { EmbedPanel } from "./EmbedPanel";
import { PdfPanel } from "./PdfPanel";
import { AttachmentList } from "./AttachmentList";
import { QuizRunner } from "./QuizRunner";
import { LearningNotes, hasAnyLearningNote, type LearningNoteValues } from "./LearningNotes";
import { CodePanel } from "./CodePanel";
import { FloatingPlayer } from "./FloatingPlayer";
import { FloatingVideoProvider } from "./useFloatingVideo";

/** The primary content region a lesson resolves to. Derived from contentType/kind. */
type PrimaryKind = "video" | "embed" | "pdf" | "quiz" | "code" | "written";

/** Optimistic state of the "mark complete" action for the active lesson. */
type MarkState = "idle" | "saving" | "error";

export interface LessonWorkspaceProps {
  course: Course;
  /** `?lesson=<slug>` deep link (matched against `lesson.slug`); first lesson when absent. */
  initialLessonSlug?: string | null;
  locale: string;
  /** Kishi-only student preview: identical UI, but no progress or quiz attempt writes. */
  previewMode?: boolean;
}

/** Flattens a course into reading order (modules by position, then lessons by position). */
function orderedLessons(course: Course): Lesson[] {
  return [...course.modules]
    .sort((a, b) => a.position - b.position)
    .flatMap((module) => [...module.lessons].sort((a, b) => a.position - b.position));
}

/**
 * Routes a lesson to its primary media region from the DB `contentType`
 * ("video" | "embed" | "text", extended by "pdf") and authoring `kind`
 * ("video" | "reference" | "written"). A dedicated quiz lesson wins first;
 * "reference" falls through to the video stage. "written" has no media stage —
 * its body is rendered entirely from blocks below.
 */
function lessonPrimaryKind(lesson: Lesson): PrimaryKind {
  const { contentType, kind } = lesson;
  if (contentType === "quiz" || kind === "quiz") return "quiz";
  if (contentType === "code" || kind === "code") return "code";
  if (contentType === "embed" || kind === "embed") return "embed";
  if (contentType === "pdf" || kind === "pdf") return "pdf";
  if (contentType === "text" || kind === "written") return "written";
  return "video";
}

/** Parses `attachmentsJson` into typed attachments, tolerating legacy `type`/string-size shapes. */
function parseAttachments(attachmentsJson: string): ClassroomAttachment[] {
  let raw: unknown;
  try {
    raw = JSON.parse(attachmentsJson || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry, index): ClassroomAttachment[] => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : null;
    if (!name) return [];
    const mimeType =
      typeof record.mimeType === "string"
        ? record.mimeType
        : typeof record.type === "string"
          ? record.type
          : undefined;
    return [
      {
        id: typeof record.id === "string" ? record.id : `attachment-${index}`,
        name,
        url: typeof record.url === "string" ? record.url : undefined,
        mimeType,
        size: typeof record.size === "number" ? record.size : undefined,
      },
    ];
  });
}

/** First PDF attachment URL — the current PDF source until a dedicated `lesson.pdfUrl` render lands. */
function firstPdfUrl(attachments: ClassroomAttachment[]): string | undefined {
  return attachments.find((attachment) => attachment.mimeType === "application/pdf" && attachment.url)?.url;
}

/** Reads a callout block's `content` by its authored `style` ("summary"/"sop"); "" when absent. */
function calloutContent(blocks: ContentBlock[], style: string): string {
  const block = blocks.find((b) => b.type === "callout" && typeof b.data.style === "string" && b.data.style === style);
  return block && typeof block.data.content === "string" ? block.data.content : "";
}

interface LessonStageProps {
  lesson: Lesson;
  attachments: ClassroomAttachment[];
  previewMode: boolean;
  onQuizPassed: () => void;
}

/** The primary media region for a lesson (video/embed/pdf/quiz). `written` renders no stage. */
function LessonStage({ lesson, attachments, previewMode, onQuizPassed }: LessonStageProps): ReactElement | null {
  switch (lessonPrimaryKind(lesson)) {
    case "embed":
      return <EmbedPanel embedUrl={lesson.embedUrl ?? undefined} title={lesson.title} />;
    case "pdf":
      return <PdfPanel pdfUrl={lesson.pdfUrl ?? firstPdfUrl(attachments)} title={lesson.title} />;
    case "quiz":
      return <QuizRunner lessonId={lesson.id} previewMode={previewMode} onPassed={onQuizPassed} />;
    case "code":
      return <CodePanel code={lesson.codeContent ?? ""} language={lesson.codeLanguage} />;
    case "written":
      return null;
    default:
      return (
        <LessonMedia
          title={lesson.title}
          videoUrl={lesson.videoUrl ?? undefined}
          videoAssetId={lesson.videoAssetId ?? undefined}
          embedUrl={lesson.embedUrl ?? undefined}
          thumbnailUrl={lesson.thumbnail ?? undefined}
        />
      );
  }
}

/**
 * The lesson workspace: two-pane on desktop (outline + content), single-column
 * on mobile (outline via the LessonOutline sheet, content below). Owns the
 * active-lesson state, deep-link URL sync, resume recording, optimistic
 * mark-complete, and prev/next/copy-link.
 */
export function LessonWorkspace({
  course,
  initialLessonSlug,
  locale,
  previewMode = false,
}: LessonWorkspaceProps): ReactElement {
  const allLessons = useMemo(() => orderedLessons(course), [course]);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => {
    // Deep-link param may be a source slug OR a lesson id — catalog cards and the
    // resume card emit `slug ?? id`, and legacy lessons carry no slug, so match
    // on either (mirrors the ?lesson= value written on selection below).
    const deepLinked = initialLessonSlug
      ? allLessons.find((lesson) => lesson.slug === initialLessonSlug || lesson.id === initialLessonSlug)
      : undefined;
    return (deepLinked ?? allLessons[0])?.id ?? null;
  });
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set(allLessons.filter((lesson) => lesson.completed).map((lesson) => lesson.id)),
  );
  const [markState, setMarkState] = useState<MarkState>("idle");
  const [copied, setCopied] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const outlineButtonRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const setOutlineVisibility = useCallback((open: boolean) => {
    setOutlineOpen(open);
    if (!open) {
      requestAnimationFrame(() => outlineButtonRef.current?.focus());
    }
  }, []);

  const activeLesson = useMemo(
    () => allLessons.find((lesson) => lesson.id === activeLessonId) ?? null,
    [allLessons, activeLessonId],
  );

  // On active-lesson change (incl. mount): shallow-sync ?lesson=<slug> without a
  // full navigation, reset the content scroll + mark state, and record the view
  // for "continue where you left off". Resume writes never block, so swallow.
  useEffect(() => {
    if (!activeLessonId) return;
    const lesson = allLessons.find((entry) => entry.id === activeLessonId);
    if (!lesson) return;
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", lesson.slug ?? lesson.id);
    window.history.replaceState(window.history.state, "", url.toString());
    contentRef.current?.scrollTo({ top: 0 });
    setMarkState("idle");
    if (!previewMode) void recordLessonView(activeLessonId).catch(() => {});
  }, [activeLessonId, allLessons, previewMode]);

  const selectLesson = useCallback((lessonId: string) => setActiveLessonId(lessonId), []);

  const handleMarkComplete = useCallback(async () => {
    if (!activeLesson || markState === "saving" || completedIds.has(activeLesson.id)) return;
    const lessonId = activeLesson.id;
    setMarkState("saving");
    setCompletedIds((prev) => new Set(prev).add(lessonId)); // optimistic
    if (previewMode) {
      setMarkState("idle");
      return;
    }
    try {
      await markLessonComplete(lessonId);
      setMarkState("idle");
    } catch {
      setCompletedIds((prev) => {
        const next = new Set(prev);
        next.delete(lessonId);
        return next;
      });
      setMarkState("error");
    }
  }, [activeLesson, completedIds, markState, previewMode]);

  const handleQuizPassed = useCallback(() => {
    if (!activeLesson) return;
    setCompletedIds((previous) => new Set(previous).add(activeLesson.id));
  }, [activeLesson]);

  const copyLink = useCallback(async () => {
    if (!activeLesson) return;
    const lessonSlug = activeLesson.slug || activeLesson.id;
    const url = `${window.location.origin}${localizedPath(locale, `/classroom/${course.slug}`)}?lesson=${lessonSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — no-op */
    }
  }, [activeLesson, course.slug, locale]);

  // Outline modules: overlay optimistic completion onto every lesson.
  const outlineModules = useMemo<Module[]>(
    () =>
      course.modules.map((module) => ({
        ...module,
        lessons: module.lessons.map((lesson) => ({ ...lesson, completed: completedIds.has(lesson.id) })),
      })),
    [course.modules, completedIds],
  );

  const activeIndex = activeLessonId ? allLessons.findIndex((lesson) => lesson.id === activeLessonId) : -1;
  const prevLesson = activeIndex > 0 ? allLessons[activeIndex - 1] : null;
  const nextLesson = activeIndex >= 0 && activeIndex < allLessons.length - 1 ? allLessons[activeIndex + 1] : null;
  const moduleTitle = activeLesson
    ? course.modules.find((module) => module.lessons.some((lesson) => lesson.id === activeLesson.id))?.title ??
      course.title
    : course.title;

  const attachments = useMemo(
    () => (activeLesson ? parseAttachments(activeLesson.attachmentsJson) : []),
    [activeLesson],
  );

  // ── Lesson body: blocks in document order, and the Learning notes fields ──
  const blocks = useMemo(() => (activeLesson ? parseLessonBlocks(activeLesson) : []), [activeLesson]);
  const transcriptBlocks = useMemo(() => blocks.filter((b) => b.type === "transcript"), [blocks]);
  // Body = every block except: transcript + summary/sop callouts (folded into
  // Learning notes below) and the first video block (consumed by the media
  // stage above).
  const bodyBlocks = useMemo(() => {
    let consumedVideo = false;
    return blocks.filter((b) => {
      if (b.type === "transcript") return false;
      if (b.type === "callout" && (b.data.style === "summary" || b.data.style === "sop")) return false;
      if (!consumedVideo && b.type === "video" && b.data.url) {
        consumedVideo = true;
        return false;
      }
      return true;
    });
  }, [blocks]);
  const transcripts = useMemo(
    () => buildTranscripts(activeLesson, transcriptBlocks, activeLesson?.transcript?.trim() ? activeLesson.transcript : ""),
    [activeLesson, transcriptBlocks],
  );
  // Learning notes: description only when the lesson has authored blocks
  // (otherwise richText was migrated into a text block and would double-render),
  // summary/sop from their callout blocks, transcript = first language, joined.
  const learningNoteValues = useMemo<LearningNoteValues>(() => {
    const [firstLang] = Object.keys(transcripts);
    const transcriptLines = firstLang ? transcripts[firstLang] : undefined;
    return {
      description: activeLesson && hasAuthoredBlocks(activeLesson) ? activeLesson.richText : "",
      summary: calloutContent(blocks, "summary"),
      sop: calloutContent(blocks, "sop"),
      transcript: (transcriptLines ?? []).map((line) => (line.t ? `${line.t} ${line.text}` : line.text)).join("\n"),
    };
  }, [activeLesson, blocks, transcripts]);

  const isCompleted = activeLesson ? completedIds.has(activeLesson.id) : false;
  const primaryKind = activeLesson ? lessonPrimaryKind(activeLesson) : "video";
  const showSecondaryQuiz = !!activeLesson && activeLesson.hasQuiz === true && primaryKind !== "quiz";

  return (
    <ClassroomForgeShell variant="player">
      <FloatingVideoProvider>
        <div className="flex h-full min-h-0">
          <LessonOutline
            modules={outlineModules}
            activeLessonId={activeLessonId}
            onSelectLesson={selectLesson}
            courseTitle={course.title}
            backHref={localizedPath(locale, "/classroom")}
            mobileOpen={outlineOpen}
            onMobileOpenChange={setOutlineVisibility}
          />

          <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
            <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <Button
                  type="button"
                  ref={outlineButtonRef}
                  variant="outline"
                  size="icon-lg"
                  onClick={() => setOutlineVisibility(true)}
                  className="lg:hidden"
                  aria-label="Open course outline"
                >
                  <Menu className="size-4" aria-hidden />
                </Button>
                <Link
                  href={localizedPath(locale, "/classroom")}
                  className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft className="size-4" aria-hidden />
                  Back
                </Link>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  onClick={copyLink}
                  className="sm:w-auto sm:px-3"
                  aria-label={copied ? "Lesson link copied" : "Copy lesson link"}
                >
                  <Link2 className="size-4" aria-hidden />
                  <span className="hidden sm:inline" aria-hidden>{copied ? "Copied" : "Copy link"}</span>
                  <span className="sr-only" aria-live="polite">{copied ? "Lesson link copied" : ""}</span>
                </Button>
                <Button
                  onClick={handleMarkComplete}
                  disabled={markState === "saving" || isCompleted}
                  variant={isCompleted ? "secondary" : "default"}
                  size="icon-lg"
                  className={cn("sm:w-auto sm:px-3", isCompleted && "text-success")}
                  aria-label={markState === "saving" ? "Saving completion" : isCompleted ? "Lesson completed" : "Mark lesson complete"}
                >
                  {markState === "saving" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : isCompleted ? (
                    <CircleCheck className="size-4" aria-hidden />
                  ) : (
                    <Check className="size-4" aria-hidden />
                  )}
                  <span className="hidden sm:inline">
                    {markState === "saving" ? "Saving" : isCompleted ? "Completed" : "Mark complete"}
                  </span>
                </Button>
              </div>
            </header>

            {markState === "error" ? (
              <p className="shrink-0 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-xs text-destructive" role="alert">
                Could not save lesson progress. Try again.
              </p>
            ) : null}

            <div ref={contentRef} className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
            {activeLesson ? (
              <div className="mx-auto flex w-full max-w-[1180px] flex-col px-4 pb-16 pt-7 sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
                <p className="text-xs font-semibold uppercase text-primary">{moduleTitle}</p>

                <h1 className="mb-6 mt-2 font-display text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
                  {activeLesson.title}
                </h1>

                  <LessonStage lesson={activeLesson} attachments={attachments} previewMode={previewMode} onQuizPassed={handleQuizPassed} />

                {/* lesson body — constrained for readable measure */}
                <div className="mt-8 flex max-w-[900px] flex-col gap-8">
                  {/* `lesson-guide` is load-bearing and scoped to the authored blocks
                      only: no @tailwindcss/typography plugin is installed, so
                      BlockRenderer's `prose` classes are inert and guide HTML falls
                      back to the reset (a dense wall, no list markers, no section
                      headers). Rules live in globals.css. Kept off the sections below
                      so it can't restyle their headings. */}
                  {bodyBlocks.length > 0 ? (
                    <div className="lesson-guide flex flex-col gap-6">
                      {bodyBlocks.map((b) => (
                        <BlockRenderer key={b.id} block={b} adminMode={false} />
                      ))}
                    </div>
                  ) : primaryKind === "written" ? (
                    <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
                      No written content for this lesson yet.
                    </p>
                  ) : null}

                  {hasAnyLearningNote(learningNoteValues) ? <LearningNotes values={learningNoteValues} /> : null}

                  {showSecondaryQuiz ? (
                    <section aria-label="Lesson quiz">
                      <h2 className="mb-3 text-lg font-semibold text-foreground">Knowledge check</h2>
                      <QuizRunner lessonId={activeLesson.id} previewMode={previewMode} onPassed={handleQuizPassed} />
                    </section>
                  ) : null}

                  {attachments.length > 0 ? (
                    <section aria-label="Lesson files">
                      <div className="mb-4 flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Resources</p>
                          <h2 className="mt-1 text-xl font-semibold text-foreground">File attachments</h2>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">{attachments.length} files</span>
                      </div>
                      <AttachmentList attachments={attachments} />
                    </section>
                  ) : null}
                </div>

                {/* prev / next */}
                <nav className="mt-12 grid gap-3 border-t border-border pt-6 sm:grid-cols-2" aria-label="Lesson navigation">
                  {prevLesson ? (
                    <button
                      type="button"
                      onClick={() => selectLesson(prevLesson.id)}
                      className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ChevronLeft className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Previous
                        </span>
                        <span className="mt-1 line-clamp-1 block text-sm font-medium text-foreground">
                          {prevLesson.title}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                  {nextLesson ? (
                    <button
                      type="button"
                      onClick={() => selectLesson(nextLesson.id)}
                      className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary">Next</span>
                        <span className="mt-1 line-clamp-1 block text-sm font-medium text-foreground">
                          {nextLesson.title}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden />
                    </button>
                  ) : null}
                </nav>
              </div>
            ) : (
              <p className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">
                This course has no lessons yet.
              </p>
            )}
            </div>
          </main>
        </div>

        <FloatingPlayer />
      </FloatingVideoProvider>
    </ClassroomForgeShell>
  );
}

