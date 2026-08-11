import type { ReactNode } from "react";

/**
 * Block types rendered by the course viewer.
 *
 * The first nine are the canonical, admin-editable blocks. The last five
 * ("lesson-hero" | "step-group" | "vocab" | "recap" | "cheatsheet") are RICH
 * READ-ONLY blocks emitted by the QU lesson importer to reproduce the QU webpage
 * lesson design (hero meta grid, numbered step timeline, vocab/recap/cheatsheet).
 * They are a TypeScript union ONLY — blocksJson is plain text, so there is NO DB
 * enum and no schema change for block types.
 */
export type BlockType =
  | "video"
  | "text"
  | "image"
  | "code"
  | "file"
  | "transcript"
  | "callout"
  | "divider"
  | "heading"
  | "embed"
  | "reference"
  | "lesson-hero"
  | "step-group"
  | "vocab"
  | "recap"
  | "cheatsheet";
export type VideoType = "youtube" | "loom" | "other";
export type BlockMoveDirection = "up" | "down";

/** What a single reference entry points at. Drives icon + navigation target. */
export type ReferenceKind = "lesson" | "course" | "video" | "resource";

/**
 * One reference target inside a "reference" block. The picker (slash command or
 * "Add reference" modal) writes these from the read-only /api/classroom/refs
 * catalog. Navigation:
 *   lesson   -> /classroom/<courseSlug>?lesson=<lessonSlug>
 *   course   -> /classroom/<courseSlug>  (or /library/<courseSlug> for written)
 *   resource -> /resources/<slug>        (or `url` when external)
 *   video    -> `url` (external player) or the lesson target when course-linked
 */
export interface ReferenceTarget {
  kind: ReferenceKind;
  id?: string;
  courseSlug?: string;
  lessonSlug?: string;
  url?: string;
  title: string;
}

/** reference data: a list of link cards rendered below the SOP body. */
export interface ReferenceData {
  refs: ReferenceTarget[];
}

/* ─── Rich block data shapes (carried inside ContentBlock.data) ──────────────
   These describe the `data` payload the importer writes for each rich block.
   Bodies authored as markdown are pre-rendered to minimal HTML at import time
   and sanitized in the renderer (same pipeline as the text/callout cases). */

/** One row in the lesson-hero metadata grid (mono uppercase label + value). */
export interface LessonHeroMeta {
  label: string;
  value: string;
}

/** lesson-hero data: breadcrumb eyebrow, large title, lede (html), meta grid. */
export interface LessonHeroData {
  crumbs?: string;
  title: string;
  /** Lede paragraph as sanitized HTML. */
  lede?: string;
  meta?: LessonHeroMeta[];
}

/** One step in the numbered walkthrough timeline. */
export interface StepData {
  num: number | string;
  title?: string;
  /** Observable result chip, e.g. "txAdmin opens at localhost:40120". */
  outcome?: string;
  /** Step body as sanitized HTML (prose + code). */
  body: string;
}

/** step-group data: ordered list of numbered steps. */
export interface StepGroupData {
  steps: StepData[];
}

/** One vocabulary term + its definition (html). */
export interface VocabTerm {
  term: string;
  def: string;
}

/** vocab data: term -> definition rows. */
export interface VocabData {
  terms: VocabTerm[];
}

/** recap data: outcome checklist. `items` are plain strings (rendered inline). */
export interface RecapData {
  items: string[];
}

/** One cheatsheet row: command/token + description (html). */
export interface CheatsheetRow {
  cmd: string;
  desc: string;
}

/** cheatsheet data: optional title + command/description rows. */
export interface CheatsheetData {
  title?: string;
  rows: CheatsheetRow[];
}

export interface ContentBlock {
  id: string;
  type: BlockType;
  data: Record<string, unknown>;
}

export interface BlockTypeOption {
  type: BlockType;
  icon: ReactNode;
  label: string;
}

export interface FileResource {
  name: string;
  url: string;
  size?: string;
  type?: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** Student APIs only return published lessons; preview may include drafts. */
  published?: boolean;
  /** Optional stable source slug (e.g. QU lesson slug) for ?lesson=<slug> deep-linking. */
  slug: string | null;
  position: number;
  /** Authoring type: "video" (video + SOP + attachments) | "reference" | "written" (QU rich blocks). */
  kind: string;
  contentType: string;
  videoUrl: string | null;
  /** Private persistent upload, streamed through the authenticated media route. */
  videoAssetId?: string | null;
  embedUrl: string | null;
  /** R2 media route or public URL of an uploaded PDF (drives `contentType: "pdf"` lessons). */
  pdfUrl?: string | null;
  /** Syntax label and source for a first-class code lesson. */
  codeLanguage?: string;
  codeContent?: string;
  /** Lesson runtime in seconds; drives the outline's "Video · 38m" subtitle. null/absent = unknown. */
  durationSeconds?: number | null;
  richText: string;
  transcript: string;
  /** Multi-language timestamped transcript JSON: {"EN":[{t,text}],...}. "" = none. */
  transcriptsJson?: string;
  attachmentsJson: string;
  blocksJson: string;
  linkedCourseSlugs: string;
  thumbnail: string | null;
  completed: boolean;
  completedAt: string | null;
  /** Server-derived: this lesson has an authored quiz (answers never shipped). */
  hasQuiz?: boolean;
}

export interface Module {
  id: string;
  title: string;
  position: number;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  published: boolean;
  /** "video" (Classroom video theater) | "written" (QU rich-block design, no video stage). */
  kind: string;
  modules: Module[];
}

