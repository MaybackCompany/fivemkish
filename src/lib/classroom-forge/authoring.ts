// classroom-forge/authoring.ts — pure transforms for structured lesson
// authoring (Summary/SOP callouts + transcript import) used by
// LessonEditorForm. Kept dependency-free so the merge/parse logic can be
// reasoned about (and unit-tested) without a DOM.

/** Minimal authored block shape (mirrors course-viewer's ContentBlock). */
interface AuthoredBlock {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

function parseBlocks(json: string): AuthoredBlock[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as AuthoredBlock[]) : [];
  } catch {
    return [];
  }
}

/** True for the two callout blocks this form owns (Summary/SOP), false for every other block. */
function isOwnedCallout(block: AuthoredBlock, style: "summary" | "sop"): boolean {
  return block.type === "callout" && block.data.style === style;
}

/**
 * Merge the Summary/SOP fields into `initialBlocksJson`, preserving every
 * other block (including QU-imported rich blocks) verbatim and in order.
 * Blank summary+SOP is a no-op — it must never create or rewrite blocksJson,
 * so imported course content can't be destroyed by an empty save.
 */
export function buildLessonBlocksJson(initialBlocksJson: string, summary: string, sop: string): string {
  const hasSummary = summary.trim().length > 0;
  const hasSop = sop.trim().length > 0;
  if (!hasSummary && !hasSop) return initialBlocksJson;

  const preserved = parseBlocks(initialBlocksJson).filter(
    (block) => !isOwnedCallout(block, "summary") && !isOwnedCallout(block, "sop"),
  );
  const next: AuthoredBlock[] = [...preserved];
  if (hasSummary) {
    next.push({ id: "summary", type: "callout", data: { style: "summary", title: "Summary", content: summary } });
  }
  if (hasSop) {
    next.push({
      id: "sop",
      type: "callout",
      data: { style: "sop", title: "Standard operating procedure", content: sop },
    });
  }
  return JSON.stringify(next);
}

/** Parse a `{lang: lines[]}` transcripts map; {} when absent/invalid. */
function parseTranscriptMap(json: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/**
 * Build the transcriptsJson to save from the admin-edited text.
 *
 * The editor only ever seeds/edits ONE language (the map's first key), so this
 * replaces just that language and preserves every other authored language
 * verbatim — editing the English transcript must never silently delete the
 * translations. Clearing the text drops only the primary language.
 */
export function buildTranscriptsJson(initialTranscriptsJson: string, editedText: string): string {
  const initial = parseTranscriptMap(initialTranscriptsJson);
  const keys = Object.keys(initial);
  const primary = keys[0] ?? "EN";

  const parsedNext = parseTranscriptToJson(editedText);
  const nextLines = parsedNext ? parseTranscriptMap(parsedNext).EN : undefined;

  const others = keys.filter((key) => key !== primary);
  if (Array.isArray(nextLines) && nextLines.length > 0) {
    // Primary first so the editor reseeds the same language on reopen.
    const out: Record<string, unknown> = { [primary]: nextLines };
    for (const key of others) out[key] = initial[key];
    return JSON.stringify(out);
  }
  if (others.length === 0) return "";
  const out: Record<string, unknown> = {};
  for (const key of others) out[key] = initial[key];
  return JSON.stringify(out);
}

/** Matches a WebVTT/SRT cue timing line, e.g. "00:01:30.500 --> 00:01:33.000" or with ",". */
const CUE_TIMING_RE = /^(?:(\d+):)?(\d{2}):(\d{2})[.,]\d{3}\s*-->\s*(?:\d+:)?\d{2}:\d{2}[.,]\d{3}/;

/** Normalizes a cue START time to "mm:ss" (hours dropped when 0) or "h:mm:ss". */
function normalizeCueStart(hours: string | undefined, minutes: string, seconds: string): string {
  const h = hours ? Number(hours) : 0;
  return h === 0 ? `${minutes}:${seconds}` : `${h}:${minutes}:${seconds}`;
}

function isSequenceNumber(line: string): boolean {
  return /^\d+$/.test(line);
}

function isWebVttHeader(line: string): boolean {
  return /^WEBVTT/i.test(line);
}

/**
 * Parse admin-pasted transcript text into the multi-language JSON the player
 * reads (`buildTranscripts` in lesson-content.ts). Detects WebVTT/SRT cue
 * timing lines and extracts one timed English line per cue (WEBVTT headers
 * and SRT sequence-number lines are skipped); plain text becomes a single
 * untimed line. "" in -> "" out (no transcript authored).
 */
export function parseTranscriptToJson(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  const hasCue = lines.some((line) => CUE_TIMING_RE.test(line));
  if (!hasCue) {
    return JSON.stringify({ EN: [{ t: "", text: trimmed }] });
  }

  const cues: { t: string; text: string }[] = [];
  let current: { t: string; text: string[] } | null = null;
  for (const line of lines) {
    const cueMatch = CUE_TIMING_RE.exec(line);
    if (cueMatch) {
      if (current) cues.push({ t: current.t, text: current.text.join(" ").trim() });
      current = { t: normalizeCueStart(cueMatch[1], cueMatch[2], cueMatch[3]), text: [] };
      continue;
    }
    if (!line || isWebVttHeader(line) || isSequenceNumber(line)) continue;
    if (current) current.text.push(line);
  }
  if (current) cues.push({ t: current.t, text: current.text.join(" ").trim() });

  return JSON.stringify({ EN: cues.filter((cue) => cue.text.length > 0) });
}

