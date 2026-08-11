"use client";

import { forwardRef, useId, useImperativeHandle, useState } from "react";
import { FileText, Loader2, ListChecks, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Field, Select, Textarea } from "./fields";
import {
  MediaPicker,
  CLASSROOM_VIDEO_MAX_BYTES,
  CLASSROOM_OTHER_MAX_BYTES,
} from "./MediaPicker";
import {
  type LessonFieldsInput,
  type LessonKind,
  type LessonContentType,
} from "@/lib/classroom-forge/admin-api";
import { buildLessonBlocksJson, buildTranscriptsJson } from "@/lib/classroom-forge/authoring";
import { LearningNotes } from "../LearningNotes";

/** Lesson field a MediaPicker writes back into (video uploads set videoAssetId). */
export type LessonMediaField = "videoUrl" | "pdfUrl" | "thumbnail";

export interface LessonFormValues {
  title: string;
  published: boolean;
  kind: LessonKind;
  contentType: LessonContentType;
  videoUrl: string;
  embedUrl: string;
  pdfUrl: string;
  codeLanguage: string;
  codeContent: string;
  /** R2 MediaAsset id for a locally uploaded video ("" = external videoUrl only). */
  videoAssetId: string;
  thumbnail: string;
  richText: string;
  attachmentsJson: string;
  /** Key ideas callout, merged into blocksJson as the owned "summary" callout on submit. */
  summary: string;
  /** Repeatable-steps callout, merged into blocksJson as the owned "sop" callout on submit. */
  sop: string;
  /** Plain text or pasted WebVTT/SRT, parsed into transcriptsJson on submit. */
  transcriptText: string;
  /** Minutes, as typed; converted to durationSeconds on submit. */
  durationMinutes: string;
  /** Structured content blocks, carried through unedited except for the owned summary/sop callouts. */
  blocksJson: string;
  /** Raw multi-language transcript JSON, carried through as the seed for transcriptText. */
  transcriptsJson: string;
}

export interface LessonEditorFormProps {
  mode: "create" | "edit";
  initial?: Partial<LessonFormValues> & {
    /** Legacy scalar transcript; used only as a seed when transcriptsJson is empty. */
    transcript?: string;
    /** Seconds seed for the Duration field; not carried in form state (derives durationMinutes). */
    durationSeconds?: number | null;
  };
  submitting: boolean;
  /** Server-side error to surface inline (e.g. validation). */
  error: string | null;
  onSubmit: (values: { title: string } & LessonFieldsInput) => void;
  onCancel: () => void;
  /**
   * Opens the QuizBuilder for this lesson. Only available in edit mode (the quiz
   * writer needs a persisted lesson id); undefined → the button renders disabled.
   */
  onEditQuiz?: () => void;
  hasQuiz?: boolean;
  /**
   * Fires on every field change with the single changed key/value — lets an
   * embedding layout (the two-pane course editor's live title + media preview)
   * mirror in-progress edits without duplicating this form's state.
   */
  onLiveChange?: <K extends keyof LessonFormValues>(key: K, value: LessonFormValues[K]) => void;
  /**
   * "hero" renders the title as a large borderless heading input (and omits the
   * compact "Lesson title" field below) for the two-pane course editor's right
   * pane; "field" (default) keeps the original compact card layout.
   */
  titlePresentation?: "field" | "hero";
  /** Rendered directly under the hero title, above the field grid — the media preview block. */
  mediaSlot?: React.ReactElement | null;
  /** Persisted lesson id used to bind private uploads to their draft owner. */
  ownerLessonId?: string;
}

/** Imperative handle so an embedding layout can clear a media field (e.g. "Delete video") without duplicating this form's state. */
export interface LessonEditorFormHandle {
  clearField: (key: "videoUrl" | "videoAssetId" | "pdfUrl" | "embedUrl" | "thumbnail") => void;
}

const KIND_OPTIONS: { value: LessonKind; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "reference", label: "Reference" },
  { value: "written", label: "Written" },
];

const CONTENT_TYPE_OPTIONS: { value: LessonContentType; label: string }[] = [
  { value: "video", label: "Video (YouTube / Loom)" },
  { value: "embed", label: "Website embed" },
  { value: "pdf", label: "PDF document" },
  { value: "text", label: "Rich text" },
  { value: "quiz", label: "Quiz" },
  { value: "code", label: "Code" },
];

interface EditorAttachment {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  size?: number;
}

function parseAttachments(value: string): EditorAttachment[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item, index) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      if (typeof row.name !== "string" || typeof row.url !== "string") return [];
      return [{
        id: typeof row.id === "string" ? row.id : `attachment-${index}`,
        name: row.name,
        url: row.url,
        mimeType: typeof row.mimeType === "string" ? row.mimeType : undefined,
        size: typeof row.size === "number" ? row.size : undefined,
      }];
    });
  } catch {
    return [];
  }
}

function isJsonArray(value: string): boolean {
  try {
    return Array.isArray(JSON.parse(value));
  } catch {
    return false;
  }
}

/** Loose shape used only to read an owned callout's content while seeding form state. */
interface AuthoredBlockLike {
  type?: unknown;
  data?: { style?: unknown; content?: unknown };
}

/** Reads the current content of the owned "summary"/"sop" callout block, "" if absent/invalid. */
function extractCalloutContent(blocksJson: string, style: "summary" | "sop"): string {
  try {
    const parsed: unknown = JSON.parse(blocksJson || "[]");
    if (!Array.isArray(parsed)) return "";
    for (const entry of parsed as AuthoredBlockLike[]) {
      if (entry?.type === "callout" && entry.data?.style === style) {
        const content = entry.data?.content;
        return typeof content === "string" ? content : "";
      }
    }
    return "";
  } catch {
    return "";
  }
}

/** Seeds the Transcript textarea from transcriptsJson's first language, falling back to legacy text. */
function extractTranscriptText(transcriptsJson: string | undefined, fallback: string): string {
  if (!transcriptsJson) return fallback;
  try {
    const parsed: unknown = JSON.parse(transcriptsJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
    const [firstLines] = Object.values(parsed as Record<string, unknown>);
    if (!Array.isArray(firstLines)) return fallback;
    const lines = firstLines
      .map((ln) => (ln && typeof ln === "object" && typeof (ln as { text?: unknown }).text === "string"
        ? (ln as { text: string }).text
        : ""))
      .filter(Boolean);
    return lines.length > 0 ? lines.join("\n") : fallback;
  } catch {
    return fallback;
  }
}

/** Seeds the Duration field: seconds -> whole minutes, "" when null/undefined. */
function secondsToMinutesInput(durationSeconds: number | null | undefined): string {
  if (durationSeconds === null || durationSeconds === undefined) return "";
  return String(Math.round(durationSeconds / 60));
}

/** durationMinutes textarea value -> durationSeconds payload value ("" or invalid -> null). */
function minutesInputToSeconds(durationMinutes: string): number | null {
  const trimmed = durationMinutes.trim();
  if (!trimmed) return null;
  const minutes = Number(trimmed);
  return Number.isFinite(minutes) ? Math.round(minutes) * 60 : null;
}

/** True when a blocksJson string parses to an empty (or invalid) array. */
function isEmptyBlocksJson(blocksJson: string): boolean {
  try {
    const parsed: unknown = JSON.parse(blocksJson || "[]");
    return !Array.isArray(parsed) || parsed.length === 0;
  } catch {
    return true;
  }
}

/**
 * Create/edit form for a single lesson. Collects every structural field; the
 * parent owns the API call (create needs moduleId, edit needs id). Input is held
 * in local state so a failed save preserves what the admin typed.
 */
export const LessonEditorForm = forwardRef<LessonEditorFormHandle, LessonEditorFormProps>(function LessonEditorForm(
  {
    mode,
    initial,
    submitting,
    error,
    onSubmit,
    onCancel,
    onEditQuiz,
    hasQuiz,
    onLiveChange,
    titlePresentation = "field",
    mediaSlot,
    ownerLessonId,
  },
  ref,
): React.ReactElement {
  const idp = useId();
  const [values, setValues] = useState<LessonFormValues>({
    title: initial?.title ?? "",
    published: initial?.published ?? false,
    kind: initial?.kind ?? "video",
    contentType: initial?.contentType ?? "video",
    videoUrl: initial?.videoUrl ?? "",
    embedUrl: initial?.embedUrl ?? "",
    pdfUrl: initial?.pdfUrl ?? "",
    codeLanguage: initial?.codeLanguage ?? "lua",
    codeContent: initial?.codeContent ?? "",
    videoAssetId: initial?.videoAssetId ?? "",
    thumbnail: initial?.thumbnail ?? "",
    richText: initial?.richText ?? "",
    attachmentsJson: initial?.attachmentsJson ?? "[]",
    summary: extractCalloutContent(initial?.blocksJson ?? "[]", "summary"),
    sop: extractCalloutContent(initial?.blocksJson ?? "[]", "sop"),
    transcriptText: extractTranscriptText(initial?.transcriptsJson, initial?.transcript ?? ""),
    durationMinutes: secondsToMinutesInput(initial?.durationSeconds),
    blocksJson: initial?.blocksJson ?? "[]",
    transcriptsJson: initial?.transcriptsJson ?? "",
  });
  const [localError, setLocalError] = useState<string | null>(null);
  /**
   * The transcript text as first seeded. The textarea can only represent ONE
   * language as plain text, so a save that rewrote transcriptsJson from it would
   * flatten authored timestamps and drop other languages. Comparing against this
   * lets an untouched transcript be omitted from the payload entirely.
   */
  const [seededTranscriptText] = useState(() =>
    extractTranscriptText(initial?.transcriptsJson, initial?.transcript ?? ""),
  );

  function set<K extends keyof LessonFormValues>(key: K, value: LessonFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    onLiveChange?.(key, value);
  }

  function changeContentType(nextType: LessonContentType) {
    if (nextType === values.contentType) return;
    const incompatible = [
      nextType !== "video" && (values.videoUrl || values.videoAssetId) ? "video" : "",
      nextType !== "embed" && values.embedUrl ? "embed" : "",
      nextType !== "pdf" && values.pdfUrl ? "PDF" : "",
      nextType !== "code" && values.codeContent ? "code" : "",
    ].filter(Boolean);
    if (
      incompatible.length > 0 &&
      !window.confirm(`Changing the content type will remove the current ${incompatible.join(", ")} fields. Continue?`)
    ) {
      return;
    }

    setValues((previous) => ({
      ...previous,
      contentType: nextType,
      ...(nextType === "video" ? {} : { videoUrl: "", videoAssetId: "" }),
      ...(nextType === "embed" ? {} : { embedUrl: "" }),
      ...(nextType === "pdf" ? {} : { pdfUrl: "" }),
      ...(nextType === "code" ? {} : { codeLanguage: "lua", codeContent: "" }),
    }));
    onLiveChange?.("contentType", nextType);
    if (nextType !== "video") {
      onLiveChange?.("videoUrl", "");
      onLiveChange?.("videoAssetId", "");
    }
    if (nextType !== "embed") onLiveChange?.("embedUrl", "");
    if (nextType !== "pdf") onLiveChange?.("pdfUrl", "");
  }

  useImperativeHandle(ref, () => ({
    clearField: (key) => set(key, ""),
  }));

  const heroMode = titlePresentation === "hero";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const title = values.title.trim();
    if (!title) {
      setLocalError("A lesson title is required.");
      return;
    }
    const attachments = values.attachmentsJson.trim() || "[]";
    if (!isJsonArray(attachments)) {
      setLocalError("Attachments must be a JSON array, e.g. [].");
      return;
    }

    const wasBlocksEmpty = isEmptyBlocksJson(values.blocksJson);
    let blocksJson = buildLessonBlocksJson(values.blocksJson, values.summary, values.sop);
    // Once Summary/SOP turn blocksJson non-empty for the FIRST time, the player
    // stops falling back to richText — keep any existing notes visible by
    // carrying them over as a text block.
    if (wasBlocksEmpty && !isEmptyBlocksJson(blocksJson) && values.richText.trim()) {
      const parsed = JSON.parse(blocksJson) as unknown[];
      parsed.unshift({ id: "richtext", type: "text", data: { content: values.richText } });
      blocksJson = JSON.stringify(parsed);
    }

    onSubmit({
      title,
      published: values.published,
      kind: values.kind,
      contentType: values.contentType,
      videoUrl: values.videoUrl.trim() || null,
      embedUrl: values.embedUrl.trim() || null,
      pdfUrl: values.pdfUrl.trim() || null,
      codeLanguage: values.codeLanguage.trim() || "lua",
      codeContent: values.codeContent,
      videoAssetId: values.videoAssetId.trim() || null,
      thumbnail: values.thumbnail.trim() || null,
      richText: values.richText,
      attachmentsJson: attachments,
      blocksJson,
      // Omitted when untouched so the route leaves the stored transcript alone —
      // otherwise an unrelated save would flatten its timestamps/languages.
      ...(values.transcriptText !== seededTranscriptText
        ? { transcriptsJson: buildTranscriptsJson(values.transcriptsJson, values.transcriptText) }
        : {}),
      durationSeconds: minutesInputToSeconds(values.durationMinutes),
    });
  }

  const shownError = localError ?? error;

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex flex-col gap-3",
        !heroMode && "rounded-lg border border-border bg-muted/40 p-3",
        heroMode && "gap-6",
      )}
    >
      {heroMode && (
        <div className="flex flex-col gap-3">
          <label htmlFor={`${idp}-title`} className="sr-only">
            Lesson title
          </label>
          <input
            id={`${idp}-title`}
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Untitled lesson"
            required
            autoFocus
            className="w-full rounded-md bg-transparent font-display text-2xl font-bold leading-tight tracking-tight text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-3xl"
          />
          {mediaSlot}
        </div>
      )}

      <div
        className={cn("grid gap-3 sm:grid-cols-2", heroMode && "rounded-lg border border-border bg-muted/40 p-3")}
      >
        {!heroMode && (
          <Field label="Lesson title" htmlFor={`${idp}-title`} className="sm:col-span-2">
            <Input
              id={`${idp}-title`}
              value={values.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Introduction to scripting"
              required
              autoFocus
            />
          </Field>
        )}

        <Field label="Kind" htmlFor={`${idp}-kind`}>
          <Select id={`${idp}-kind`} value={values.kind} onChange={(e) => set("kind", e.target.value as LessonKind)}>
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Content type" htmlFor={`${idp}-content-type`}>
          <Select
            id={`${idp}-content-type`}
            value={values.contentType}
            onChange={(e) => changeContentType(e.target.value as LessonContentType)}
          >
            {CONTENT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex min-h-10 items-center justify-between gap-4 rounded-lg border border-border bg-background px-3 sm:col-span-2">
          <div>
            <p className="text-sm font-medium text-foreground">Student visibility</p>
            <p className="text-xs text-muted-foreground">
              {values.published ? "Published lessons are visible to enrolled students." : "Draft lessons appear only in the editor and student preview."}
            </p>
          </div>
          <label className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={values.published}
              onChange={(event) => set("published", event.target.checked)}
              className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
            />
            Published
          </label>
        </div>

        {values.contentType === "video" ? <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Field
            label="Video URL"
            htmlFor={`${idp}-video`}
            hint="External YouTube / Loom link, or upload a file below."
          >
            <Input
              id={`${idp}-video`}
              type="url"
              value={values.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
              placeholder="YouTube or Loom URL"
            />
          </Field>
          {mode === "edit" && ownerLessonId ? (
            <MediaPicker
              kind="video"
              ownerLessonId={ownerLessonId}
              accept="video/mp4,video/webm"
              maxBytes={CLASSROOM_VIDEO_MAX_BYTES}
              label="Upload video"
              onUploaded={(result) => set("videoAssetId", result.ref)}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Create the draft lesson before uploading a video.</p>
          )}
          {values.videoAssetId && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground">
              <span className="truncate">Local video attached</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => set("videoAssetId", "")}
                aria-label="Remove uploaded video"
                title="Remove uploaded video"
              >
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div> : null}

        {values.contentType === "embed" ? <Field label="Embed URL" htmlFor={`${idp}-embed`} className="sm:col-span-2">
          <Input
            id={`${idp}-embed`}
            type="url"
            value={values.embedUrl}
            onChange={(e) => set("embedUrl", e.target.value)}
            placeholder="Website URL to embed"
          />
        </Field> : null}

        {values.contentType === "pdf" ? <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Field
            label="PDF URL"
            htmlFor={`${idp}-pdf`}
            hint="Link a PDF, or upload one below (served via the access gate)."
          >
            <Input
              id={`${idp}-pdf`}
              type="text"
              inputMode="url"
              value={values.pdfUrl}
              onChange={(e) => set("pdfUrl", e.target.value)}
              placeholder="Link to a PDF resource"
            />
          </Field>
          {mode === "edit" && ownerLessonId ? (
            <MediaPicker
              kind="pdf"
              ownerLessonId={ownerLessonId}
              accept="application/pdf"
              maxBytes={CLASSROOM_OTHER_MAX_BYTES}
              label="Upload PDF"
              onUploaded={(result) => set("pdfUrl", result.ref)}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Create the draft lesson before uploading a PDF.</p>
          )}
        </div> : null}

        {values.contentType === "code" ? (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[180px_minmax(0,1fr)]">
            <Field label="Language" htmlFor={`${idp}-code-language`}>
              <Select
                id={`${idp}-code-language`}
                value={values.codeLanguage}
                onChange={(e) => set("codeLanguage", e.target.value)}
              >
                {['lua', 'javascript', 'typescript', 'html', 'css', 'json', 'sql', 'bash'].map((language) => (
                  <option key={language} value={language}>{language}</option>
                ))}
              </Select>
            </Field>
            <Field label="Code" htmlFor={`${idp}-code-content`}>
              <Textarea
                id={`${idp}-code-content`}
                value={values.codeContent}
                onChange={(e) => set("codeContent", e.target.value)}
                rows={16}
                spellCheck={false}
                className="font-mono text-xs"
                placeholder="print('Hello FiveM')"
              />
            </Field>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Field label="Thumbnail URL" htmlFor={`${idp}-thumb`} hint="Image URL, or upload one below.">
            <Input
              id={`${idp}-thumb`}
              type="text"
              inputMode="url"
              value={values.thumbnail}
              onChange={(e) => set("thumbnail", e.target.value)}
              placeholder="Lesson thumbnail image URL"
            />
          </Field>
          {mode === "edit" ? (
            <MediaPicker
              kind="image"
              accept="image/png,image/jpeg,image/webp"
              maxBytes={CLASSROOM_OTHER_MAX_BYTES}
              label="Upload image"
              onUploaded={(result) => set("thumbnail", result.ref)}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Create the draft lesson before uploading an image.</p>
          )}
        </div>

        <Field
          label="Duration (minutes)"
          htmlFor={`${idp}-duration`}
          hint="Shown on catalog cards."
        >
          <Input
            id={`${idp}-duration`}
            type="number"
            min="0"
            value={values.durationMinutes}
            onChange={(e) => set("durationMinutes", e.target.value)}
            placeholder="e.g. 12"
          />
        </Field>

        {/* "Learning notes" — the reference classroom's Description / Summary / SOP /
            Transcript grid. Description maps to `richText` (we have no description
            column); Summary/SOP round-trip through the owned blocksJson callouts and
            Transcript through transcriptsJson, all handled in handleSubmit. */}
        <LearningNotes
          className="sm:col-span-2"
          values={{
            description: values.richText,
            summary: values.summary,
            sop: values.sop,
            transcript: values.transcriptText,
          }}
          onChange={(key, value) => {
            if (key === "description") set("richText", value);
            else if (key === "summary") set("summary", value);
            else if (key === "sop") set("sop", value);
            else set("transcriptText", value);
          }}
        />

        <section className="flex flex-col gap-3 sm:col-span-2" aria-labelledby={`${idp}-attachments-title`}>
          <div>
            <h3 id={`${idp}-attachments-title`} className="text-sm font-semibold text-foreground">Attachments</h3>
            <p className="text-xs text-muted-foreground">PDF, image, text, Lua, Markdown, or JSON. Maximum 50MB.</p>
          </div>
          {mode === "edit" && ownerLessonId ? (
            <MediaPicker
              kind="file"
              ownerLessonId={ownerLessonId}
              accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,application/json,.lua,.md,.txt,.json"
              maxBytes={CLASSROOM_OTHER_MAX_BYTES}
              label="Upload attachment"
              onUploaded={(result) => {
                const next = [...parseAttachments(values.attachmentsJson), {
                  id: result.assetId ?? `attachment-${Date.now()}`,
                  name: result.originalName ?? "Attachment",
                  url: result.ref,
                  mimeType: result.mimeType,
                  size: result.sizeBytes,
                }];
                set("attachmentsJson", JSON.stringify(next));
              }}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Create the draft lesson before uploading attachments.</p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {parseAttachments(values.attachmentsJson).map((attachment) => (
              <div key={attachment.id} className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2">
                <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{attachment.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => set("attachmentsJson", JSON.stringify(parseAttachments(values.attachmentsJson).filter((item) => item.id !== attachment.id)))}
                  aria-label={`Remove ${attachment.name}`}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {mode === "edit" && values.contentType === "quiz" ? (
        <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ListChecks className="size-4 text-primary" aria-hidden="true" />
            <span>{hasQuiz ? "Quiz ready" : "No questions yet"}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onEditQuiz}>
            Open quiz builder
          </Button>
        </div>
      ) : null}

      {shownError && (
        <p className="text-xs text-destructive" role="alert" aria-live="assertive">
          {shownError}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          {mode === "edit" ? "Save lesson" : values.contentType === "quiz" ? "Create quiz" : "Add lesson"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
});

