// classroom-forge/types.ts — shared media/attachment type shapes.
//
// Consolidates the duplicated/narrowed interfaces from the quasar-next-classroom
// reference (classroom-media.tsx, classroom-lesson-media.tsx, classroom-attachments.tsx)
// into one coherent set. This is the single source of truth for classroom-forge's
// media helpers (`./media`) and the components that will consume them.

/** Discriminates the kind of media a lesson/asset resolves to. */
export type MediaKind = "video" | "pdf" | "image" | "file";

/** A single lesson attachment as seen by the media helpers (name/size live on `ClassroomAttachment`). */
export interface ClassroomAttachmentMedia {
  mimeType?: string;
  url?: string;
}

/** Media fields a lesson may carry: video, embed, pdf, and its attachments. */
export interface ClassroomLessonMedia {
  attachments?: ClassroomAttachmentMedia[];
  embedUrl?: string;
  pdfUrl?: string;
  videoUrl?: string;
  videoAssetId?: string;
}

/** One chapter's worth of lessons, as needed for course-thumbnail fallback. */
export interface ClassroomChapterMedia {
  lessons: ClassroomLessonMedia[];
}

/** Course-level media shape: cover image plus nested chapters/lessons for thumbnail fallback. */
export interface ClassroomCourseMedia {
  image?: string;
  chapters: ClassroomChapterMedia[];
}

/** A resolved, playable video: either a direct file/blob or an embeddable frame. */
export interface PlayableMedia {
  kind: "frame" | "video";
  url: string;
}

/** A resolved thumbnail source and how to render it. */
export interface ThumbnailSource {
  kind: "embed" | "image" | "pdf" | "video";
  url: string;
}

/** A file attached to a lesson (uploads or external links), as shown in a resources panel. */
export interface ClassroomAttachment {
  id: string;
  mimeType?: string;
  name: string;
  size?: number;
  url?: string;
}

