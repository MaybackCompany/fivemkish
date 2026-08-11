"use client";

// classroom-forge/admin/LessonEditorPane.tsx — the right pane of the QNC-parity
// course editor: module eyebrow, hero lesson title, live media preview, then
// the full LessonEditorForm. Owns nothing persisted — `CourseEditorPanel` is
// the single source of truth for course/module/lesson state and the API
// calls; this pane only mirrors LessonEditorForm's in-progress field values
// (via `onLiveChange`) into the title/preview and reports "the admin typed
// something" up via `onDirty` so the panel can guard navigation.

import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { BookOpen } from "lucide-react";

import {
  LessonEditorForm,
  type LessonEditorFormHandle,
  type LessonEditorFormProps,
  type LessonFormValues,
} from "./LessonEditorForm";
import { LessonMediaPreview } from "./LessonMediaPreview";
import type { LessonContentType, LessonFieldsInput } from "@/lib/classroom-forge/admin-api";

export interface LessonEditorPaneProps {
  moduleTitle: string;
  mode: "create" | "edit";
  initial?: LessonEditorFormProps["initial"];
  submitting: boolean;
  error: string | null;
  hasQuiz?: boolean;
  onSubmit: (values: { title: string } & LessonFieldsInput) => void;
  onCancel: () => void;
  onEditQuiz?: () => void;
  /** Any field changed since this pane mounted (mount-per-lesson via a `key` at the call site). */
  onDirty: () => void;
  ownerLessonId?: string;
}

type LivePreviewState = Pick<LessonFormValues, "title" | "contentType" | "videoUrl" | "videoAssetId" | "pdfUrl" | "embedUrl">;

function seedLive(initial: LessonEditorFormProps["initial"]): LivePreviewState {
  return {
    title: initial?.title ?? "",
    contentType: initial?.contentType ?? "video",
    videoUrl: initial?.videoUrl ?? "",
    videoAssetId: initial?.videoAssetId ?? "",
    pdfUrl: initial?.pdfUrl ?? "",
    embedUrl: initial?.embedUrl ?? "",
  };
}

/** No lesson selected and nothing is being created — the outline's empty state. */
export function LessonEditorEmptyState(): ReactElement {
  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col items-center justify-center gap-2 px-4 py-20 text-center">
      <BookOpen className="size-7 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm font-medium text-foreground">Select a lesson from the outline</p>
      <p className="text-xs text-muted-foreground">Or add one to a module to start building this course.</p>
    </div>
  );
}

export function LessonEditorPane({
  moduleTitle,
  mode,
  initial,
  submitting,
  error,
  hasQuiz,
  onSubmit,
  onCancel,
  onEditQuiz,
  onDirty,
  ownerLessonId,
}: LessonEditorPaneProps): ReactElement {
  const formRef = useRef<LessonEditorFormHandle>(null);
  const [live, setLive] = useState<LivePreviewState>(() => seedLive(initial));

  function handleLiveChange<K extends keyof LessonFormValues>(key: K, value: LessonFormValues[K]): void {
    setLive((prev) => (key in prev ? { ...prev, [key]: value } : prev));
    onDirty();
  }

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col px-4 py-6 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">{moduleTitle}</p>
      <div className="mt-2">
        <LessonEditorForm
          ref={formRef}
          mode={mode}
          initial={initial}
          submitting={submitting}
          error={error}
          hasQuiz={hasQuiz}
          onSubmit={onSubmit}
          onCancel={onCancel}
          onEditQuiz={onEditQuiz}
          titlePresentation="hero"
          onLiveChange={handleLiveChange}
          mediaSlot={
            <LessonMediaPreview
              contentType={live.contentType as LessonContentType}
              title={live.title || "Untitled lesson"}
              videoUrl={live.videoUrl}
              videoAssetId={live.videoAssetId}
              pdfUrl={live.pdfUrl}
              embedUrl={live.embedUrl}
              onDeleteVideo={() => {
                formRef.current?.clearField("videoUrl");
                formRef.current?.clearField("videoAssetId");
              }}
              onDeletePdf={() => formRef.current?.clearField("pdfUrl")}
            />
          }
          ownerLessonId={ownerLessonId}
        />
      </div>
    </div>
  );
}

