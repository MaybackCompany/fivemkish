// classroom-forge/lesson-content.ts — lesson body parsing for the forge player.
//
// Turns a lesson's stored content into the pieces the workspace renders: the
// ordered `ContentBlock[]` (migrating legacy scalar fields when blocksJson is
// empty) and the multi-language transcript map. Ported from the (now-removed)
// CoursePlayerV2 data layer, minus the attachmentsJson→file-block migration —
// forge renders attachments through its own AttachmentList, so migrating them
// into blocks here would double-render them.

import type { ContentBlock, Lesson } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

/** One transcript line. `t` is a timestamp label ("01:30"); empty = untimed. */
export interface TranscriptLine {
  t: string;
  text: string;
}

/** Language code → ordered transcript lines. */
export type TranscriptMap = Record<string, TranscriptLine[]>;

/**
 * True when the lesson carries authored `blocksJson` (a non-empty block array),
 * as opposed to only the legacy scalar fields `parseLessonBlocks` migrates. The
 * player uses this to decide whether `richText` is safe to show as a
 * standalone "Description" note — when blocksJson is empty, richText is
 * migrated into a text block and would double-render.
 */
export function hasAuthoredBlocks(lesson: Lesson): boolean {
  try {
    const parsed: unknown = JSON.parse(lesson.blocksJson || "[]");
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

/**
 * Parse a lesson's `blocksJson` into ordered content blocks. When it is empty,
 * migrate the legacy scalar fields (videoUrl → video, richText → text,
 * transcript → transcript) so pre-block lessons still render a full body.
 * attachmentsJson is intentionally NOT migrated (AttachmentList owns it).
 */
export function parseLessonBlocks(lesson: Lesson): ContentBlock[] {
  let blocks: ContentBlock[] = [];
  try {
    const parsed: unknown = JSON.parse(lesson.blocksJson || "[]");
    if (Array.isArray(parsed)) blocks = parsed as ContentBlock[];
  } catch {
    blocks = [];
  }
  if (blocks.length > 0) return blocks;

  const migrated: ContentBlock[] = [];
  if (lesson.videoUrl) migrated.push({ id: "v", type: "video", data: { url: lesson.videoUrl } });
  if (lesson.richText) migrated.push({ id: "t", type: "text", data: { content: lesson.richText } });
  if (lesson.transcript) migrated.push({ id: "tr", type: "transcript", data: { content: lesson.transcript } });
  return migrated;
}

/**
 * Resolve a lesson's transcript into the multi-language shape. Prefers the
 * authored `transcriptsJson` ({lang:[{t,text}]}); falls back to transcript
 * blocks, then the legacy `transcript` field as a single untimed EN entry.
 */
export function buildTranscripts(
  lesson: Lesson | null,
  transcriptBlocks: ContentBlock[],
  legacyTranscript: string,
): TranscriptMap {
  if (lesson?.transcriptsJson) {
    try {
      const parsed: unknown = JSON.parse(lesson.transcriptsJson);
      // Must be a plain object of { lang: [{t,text}] }; reject arrays/strings.
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const out: TranscriptMap = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (!Array.isArray(v)) continue;
          const lines = v.filter(
            (ln): ln is TranscriptLine =>
              !!ln && typeof ln === "object" && typeof (ln as TranscriptLine).text === "string",
          );
          if (lines.length > 0) out[k] = lines;
        }
        if (Object.keys(out).length > 0) return out;
      }
    } catch {
      /* fall through to legacy */
    }
  }
  const blockText = transcriptBlocks
    .map((b) => (typeof b.data.content === "string" ? b.data.content : ""))
    .filter(Boolean)
    .join("\n\n");
  const text = blockText || legacyTranscript;
  return text.trim() ? { EN: [{ t: "", text }] } : {};
}

