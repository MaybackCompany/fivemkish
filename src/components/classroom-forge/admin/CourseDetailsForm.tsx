"use client";

// classroom-forge/admin/CourseDetailsForm.tsx — course-level metadata (title,
// description, cover, category, level, badge, access, kind, tags). Extracted
// verbatim from the pre-QNC CourseEditorPanel so the two-pane redesign has a
// home for it: selecting "Course settings" in the outline sidebar shows this
// in the right pane instead of a lesson. Explicit save, own inline "Saved".

import { useState } from "react";
import type { ReactElement } from "react";
import { Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/Toast";
import { parseTags } from "@/lib/classroom-forge/data";
import { COURSE_KIND_OPTIONS, Field, PERMISSION_LEVELS, Select, Textarea } from "./fields";
import { MediaPicker, CLASSROOM_OTHER_MAX_BYTES } from "./MediaPicker";
import {
  adminErrorMessage,
  updateCourse,
  type AdminCourse,
  type CourseKind,
} from "@/lib/classroom-forge/admin-api";

/** Tag limits mirror the admin route + `parseTags` validation. */
const MAX_TAGS = 12;
const MAX_TAG_LENGTH = 40;

interface DetailsForm {
  title: string;
  description: string;
  coverImage: string;
  category: string;
  level: string;
  permissionLevel: number;
  kind: CourseKind;
  tags: string[];
  badge: string;
  durationMinutes: string;
}

function asCourseKind(value: string): CourseKind {
  return value === "written" ? "written" : "video";
}

function detailsFrom(course: AdminCourse): DetailsForm {
  return {
    title: course.title,
    description: course.description ?? "",
    coverImage: course.coverImage ?? "",
    category: course.category ?? "",
    level: course.level ?? "",
    permissionLevel: course.permissionLevel,
    kind: asCourseKind(course.kind),
    tags: parseTags(course.tags),
    badge: course.badge ?? "",
    durationMinutes: course.durationSeconds > 0 ? String(Math.round(course.durationSeconds / 60)) : "",
  };
}

export interface CourseDetailsFormProps {
  course: AdminCourse;
  /** Called with the merged course after a successful save (parent updates its `course` state). */
  onSaved: (updated: AdminCourse) => void;
  /** Called after any change that affects the course list (title/category/etc). */
  onChanged: () => void;
}

export function CourseDetailsForm({ course, onSaved, onChanged }: CourseDetailsFormProps): ReactElement {
  const { toast } = useToast();
  const [details, setDetails] = useState<DetailsForm>(() => detailsFrom(course));
  const [tagDraft, setTagDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function edit<K extends keyof DetailsForm>(key: K, value: DetailsForm[K]) {
    setDetails((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
    setError(null);
  }

  function addTag(raw: string) {
    const tag = raw.trim();
    if (!tag || tag.length > MAX_TAG_LENGTH) return;
    setDetails((prev) => {
      if (prev.tags.length >= MAX_TAGS) return prev;
      if (prev.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return prev;
      return { ...prev, tags: [...prev.tags, tag] };
    });
    setTagDraft("");
    setSaved(false);
    setError(null);
  }

  function removeTag(tag: string) {
    setDetails((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
    setSaved(false);
    setError(null);
  }

  function onTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagDraft);
    } else if (e.key === "Backspace" && tagDraft === "" && details.tags.length > 0) {
      removeTag(details.tags[details.tags.length - 1]);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!details.title.trim()) {
      setError("A course title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateCourse({
        courseId: course.id,
        title: details.title.trim(),
        description: details.description,
        coverImage: details.coverImage.trim() || null,
        category: details.category,
        level: details.level,
        permissionLevel: details.permissionLevel,
        kind: details.kind,
        tags: details.tags,
        badge: details.badge,
        durationSeconds: details.durationMinutes.trim()
          ? Math.max(0, Math.round(Number(details.durationMinutes) * 60))
          : 0,
      });
      onSaved({
        ...course,
        title: updated.title,
        description: updated.description,
        coverImage: updated.coverImage,
        category: updated.category,
        level: updated.level,
        permissionLevel: updated.permissionLevel,
        kind: updated.kind,
        badge: updated.badge,
        durationSeconds: updated.durationSeconds,
      });
      setSaved(true);
      toast("Course details saved");
      onChanged();
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={save}
      className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-4 py-6 sm:px-6"
      aria-label="Course details"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Course settings</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">{course.title}</h1>
      </div>

      <div className="grid gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2">
        <Field label="Title" htmlFor="course-title" className="sm:col-span-2">
          <Input id="course-title" value={details.title} onChange={(e) => edit("title", e.target.value)} required />
        </Field>

        <Field label="Description" htmlFor="course-description" className="sm:col-span-2">
          <Textarea
            id="course-description"
            value={details.description}
            onChange={(e) => edit("description", e.target.value)}
            rows={3}
            placeholder="What learners will achieve in this course..."
          />
        </Field>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Field
            label="Cover image URL"
            htmlFor="course-cover"
            hint="Used as the course thumbnail. Paste a URL, or upload an image below."
          >
            <Input
              id="course-cover"
              type="text"
              inputMode="url"
              value={details.coverImage}
              onChange={(e) => edit("coverImage", e.target.value)}
              placeholder="https://..."
            />
          </Field>
          <MediaPicker
            kind="image"
            accept="image/png,image/jpeg,image/webp"
            maxBytes={CLASSROOM_OTHER_MAX_BYTES}
            label="Upload cover"
            onUploaded={(result) => edit("coverImage", result.ref)}
          />
        </div>

        <Field label="Category" htmlFor="course-category">
          <Input
            id="course-category"
            value={details.category}
            onChange={(e) => edit("category", e.target.value)}
            placeholder="e.g. Scripting"
          />
        </Field>

        <Field label="Level" htmlFor="course-level">
          <Input
            id="course-level"
            value={details.level}
            onChange={(e) => edit("level", e.target.value)}
            placeholder="e.g. Beginner"
          />
        </Field>

        <Field label="Badge" htmlFor="course-badge" hint="Catalog ribbon, e.g. NEW.">
          <Input
            id="course-badge"
            value={details.badge}
            onChange={(e) => edit("badge", e.target.value)}
            placeholder="NEW"
            maxLength={40}
          />
        </Field>

        <Field label="Duration (minutes)" htmlFor="course-duration" hint="Blank uses the sum of lesson durations.">
          <Input
            id="course-duration"
            type="number"
            min={0}
            max={60000}
            value={details.durationMinutes}
            onChange={(e) => edit("durationMinutes", e.target.value)}
            placeholder="Automatic"
          />
        </Field>

        <Field label="Access level" htmlFor="course-permission">
          <Select
            id="course-permission"
            value={details.permissionLevel}
            onChange={(e) => edit("permissionLevel", Number(e.target.value))}
          >
            {PERMISSION_LEVELS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Course kind" htmlFor="course-kind">
          <Select id="course-kind" value={details.kind} onChange={(e) => edit("kind", asCourseKind(e.target.value))}>
            {COURSE_KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="course-tags" className="text-xs font-medium text-foreground">
            Tags
          </label>
          {details.tags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Current tags">
              {details.tags.map((tag) => (
                <li
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="rounded-full transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Input
            id="course-tags"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={onTagKeyDown}
            onBlur={() => addTag(tagDraft)}
            placeholder="e.g. Professor RED"
            maxLength={MAX_TAG_LENGTH}
            disabled={details.tags.length >= MAX_TAGS}
            aria-describedby="course-tags-hint"
          />
          <p id="course-tags-hint" className="text-xs text-muted-foreground">
            Press Enter or comma to add. Up to {MAX_TAGS} tags, each {MAX_TAG_LENGTH} characters or fewer.
          </p>
        </div>
      </div>

      {error && (
        <p className="text-xs text-destructive" role="alert" aria-live="assertive">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={saving}>
          {saving && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          Save details
        </Button>
        <span className="text-xs text-success" aria-live="polite">
          {saved ? "Saved" : ""}
        </span>
      </div>
    </form>
  );
}

