"use client";

import type { ReactElement } from "react";
import { useLocale } from "next-intl";
import { ArrowLeft, Check, Copy, Eye, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { localizedPath } from "@/lib/member-navigation";
import { CourseOutlineSidebar } from "./CourseOutlineSidebar";
import { CourseDetailsForm } from "./CourseDetailsForm";
import { LessonEditorPane, LessonEditorEmptyState } from "./LessonEditorPane";
import { QuizBuilder } from "./QuizBuilder";
import { findLesson, defaultView, useCourseEditor } from "./useCourseEditor";
import type { AdminLesson, LessonContentType, LessonKind } from "@/lib/classroom-forge/admin-api";

export interface CourseEditorPanelProps {
  courseSlug: string;
  onClose: () => void;
  /** Called after any change that affects the course list (counts / status). */
  onChanged: () => void;
}

function asLessonKind(value: string): LessonKind {
  return value === "reference" || value === "written" ? value : "video";
}
function asContentType(value: string): LessonContentType {
  return value === "embed" || value === "text" || value === "pdf" || value === "quiz" || value === "code"
    ? value
    : "video";
}

function lessonInitial(lesson: AdminLesson) {
  return {
    title: lesson.title,
    published: lesson.published,
    kind: asLessonKind(lesson.kind),
    contentType: asContentType(lesson.contentType),
    videoUrl: lesson.videoUrl ?? "",
    embedUrl: lesson.embedUrl ?? "",
    pdfUrl: lesson.pdfUrl ?? "",
    codeLanguage: lesson.codeLanguage ?? "lua",
    codeContent: lesson.codeContent ?? "",
    videoAssetId: lesson.videoAssetId ?? "",
    thumbnail: lesson.thumbnail ?? "",
    richText: lesson.richText ?? "",
    transcript: lesson.transcript ?? "",
    attachmentsJson: lesson.attachmentsJson ?? "[]",
    blocksJson: lesson.blocksJson ?? "[]",
    transcriptsJson: lesson.transcriptsJson ?? "",
    durationSeconds: lesson.durationSeconds ?? null,
  };
}

/**
 * Two-pane course editor (Quasar Next Classroom instructor-mode parity):
 * `CourseOutlineSidebar` on the left, the selected lesson's editor (or the
 * course-settings form) on the right. All state and mutations live in
 * `useCourseEditor` — this component is render-only: outline + top bar +
 * whichever right-pane view is active.
 */
export function CourseEditorPanel({ courseSlug, onClose, onChanged }: CourseEditorPanelProps): ReactElement {
  const { toast } = useToast();
  const locale = useLocale();
  const e = useCourseEditor(courseSlug, onChanged);

  async function copyLink() {
    if (!e.course) return;
    const url = `${window.location.origin}${localizedPath(locale, `/classroom/manage/preview/${e.course.slug}`)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast("Could not copy the link", "error");
    }
  }

  function handleBack() {
    if (e.dirty && !window.confirm("Discard unsaved changes to this lesson?")) return;
    onClose();
  }

  if (e.loading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-24 text-sm text-muted-foreground" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading course...
      </div>
    );
  }

  if (e.loadError || !e.course) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-sm text-destructive" role="alert">
          {e.loadError ?? "Course unavailable."}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => e.reload()}>
            Retry
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Back to courses
          </Button>
        </div>
      </div>
    );
  }

  const course = e.course;
  const rightView = e.rightView;
  const selected = rightView.kind === "lesson" ? findLesson(course, rightView.lessonId) : null;
  const creatingModule = rightView.kind === "create" ? course.modules.find((m) => m.id === rightView.moduleId) : undefined;
  const previewHref = localizedPath(locale, `/classroom/manage/preview/${course.slug}`);
  const saving = e.lessonSaving || e.busyKey !== null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row">
      <CourseOutlineSidebar
        course={course}
        selectedLessonId={rightView.kind === "lesson" ? rightView.lessonId : null}
        settingsSelected={rightView.kind === "settings"}
        busyKey={e.busyKey}
        onBack={handleBack}
        onSelectSettings={() => e.go({ kind: "settings" })}
        onSelectLesson={(lessonId) => e.go({ kind: "lesson", lessonId })}
        addingModule={e.addingModule}
        newModuleTitle={e.newModuleTitle}
        moduleSaving={e.moduleSaving}
        moduleError={e.moduleError}
        onStartAddModule={() => e.setAddingModule(true)}
        onCancelAddModule={() => {
          e.setAddingModule(false);
          e.setModuleError(null);
        }}
        onNewModuleTitleChange={e.setNewModuleTitle}
        onSubmitAddModule={e.addModule}
        renamingModuleId={e.renamingModuleId}
        renameModuleTitle={e.renameModuleTitle}
        onStartRenameModule={(mod) => {
          e.setRenamingModuleId(mod.id);
          e.setRenameModuleTitle(mod.title);
        }}
        onCancelRenameModule={() => e.setRenamingModuleId(null)}
        onRenameModuleTitleChange={e.setRenameModuleTitle}
        onSubmitRenameModule={e.renameModule}
        onMoveModule={e.moveModule}
        onReorderModules={e.applyModuleOrder}
        onDeleteModule={e.askDeleteModule}
        onMoveLesson={e.moveLesson}
        onReorderLessons={e.applyLessonOrder}
        onAddLesson={(moduleId, contentType) => e.go({ kind: "create", moduleId, contentType })}
        onDuplicateLesson={(lesson) => void e.duplicateLesson(lesson)}
        onDeleteLesson={e.askDeleteLesson}
        onCopyLink={copyLink}
      />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto" data-lenis-prevent>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <Button variant="ghost" size="sm" onClick={handleBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            {saving ? (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-medium text-muted-foreground" aria-live="polite">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Saving
              </span>
            ) : e.justSaved ? (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-medium text-muted-foreground" aria-live="polite">
                <Check className="size-3.5" aria-hidden="true" />
                Saved
              </span>
            ) : null}
            <a href={previewHref} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Eye className="size-4" aria-hidden="true" />
              Preview
            </a>
            <Button variant="outline" size="sm" onClick={copyLink}>
              <Copy className="size-4" aria-hidden="true" />
              Copy link
            </Button>
          </div>
        </div>

        {rightView.kind === "settings" ? (
          <CourseDetailsForm course={course} onSaved={e.applyCourseDetails} onChanged={onChanged} />
        ) : rightView.kind === "lesson" && selected ? (
          <LessonEditorPane
            key={`${selected.lesson.id}-${e.resetKey}`}
            ownerLessonId={selected.lesson.id}
            moduleTitle={selected.mod.title}
            mode="edit"
            initial={lessonInitial(selected.lesson)}
            submitting={e.lessonSaving}
            error={e.lessonError}
            hasQuiz={selected.lesson.hasQuiz}
            onSubmit={(values) => e.saveLesson(selected.lesson.id, values)}
            onCancel={e.discardLessonEdits}
            onEditQuiz={() => e.setQuizFor({ id: selected.lesson.id, title: selected.lesson.title })}
            onDirty={e.markDirty}
          />
        ) : rightView.kind === "create" && creatingModule ? (
          <LessonEditorPane
            key={`create-${creatingModule.id}-${rightView.contentType}`}
            moduleTitle={creatingModule.title}
            mode="create"
            initial={{
              published: false,
              contentType: rightView.contentType,
              kind: rightView.contentType === "video" ? "video" : rightView.contentType === "text" || rightView.contentType === "code" ? "written" : "reference",
            }}
            submitting={e.lessonSaving}
            error={e.lessonError}
            onSubmit={(values) => e.addLesson(creatingModule.id, values)}
            onCancel={() => e.go(defaultView(course))}
            onDirty={e.markDirty}
          />
        ) : (
          <LessonEditorEmptyState />
        )}
      </main>

      <ConfirmDialog
        open={e.confirm !== null}
        title={e.confirm?.title ?? ""}
        message={e.confirm?.message ?? ""}
        confirmLabel={e.confirm?.confirmLabel ?? "Delete"}
        variant="danger"
        onConfirm={() => e.confirm?.onConfirm()}
        onCancel={() => e.setConfirm(null)}
      />

      {e.quizFor && (
        <QuizBuilder
          lessonId={e.quizFor.id}
          lessonTitle={e.quizFor.title}
          open={e.quizFor !== null}
          onOpenChange={(open) => {
            if (!open) e.setQuizFor(null);
          }}
          onSaved={() => {
            void e.refreshTree();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

