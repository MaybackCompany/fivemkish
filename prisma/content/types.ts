// Shared shapes for authored classroom content. Consumed by the per-course
// lesson modules, the course catalog (courses.ts), prisma/seed.ts (fresh
// installs), and scripts/seed-course-content.ts (live backfill/migration).
//
// Block contract (see classroom/[slug]/course-viewer/BlockRenderer.tsx):
//   heading  -> { text }
//   text     -> { content }   // sanitized HTML, main column
//   code     -> { code, language?, filename? }
//   divider  -> {}
//   callout  -> { style?, title?, content? }  // routed to the side SOP panel

export interface LessonBlock {
  id: string;
  type: "heading" | "text" | "code" | "divider" | "callout";
  data: Record<string, unknown>;
}

export interface LessonContent {
  title: string;
  position: number;
  contentType: string;
  blocks: LessonBlock[];
}

export interface CourseContent {
  /** Desired slug for this course. */
  slug: string;
  /** Legacy slug to migrate from, if this course replaces an older draft. */
  oldSlug?: string;
  title: string;
  description: string;
  permissionLevel: number;
  published: boolean;
  position: number;
  lessons: LessonContent[];
}

