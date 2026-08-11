import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";

// Known content-block types — must stay in sync with the BlockType union in
// src/app/[locale]/classroom/[slug]/course-viewer/types.ts. Duplicated here so
// this API route does not import client component code.
const KNOWN_BLOCK_TYPES = new Set<string>([
  "video",
  "text",
  "image",
  "code",
  "file",
  "transcript",
  "callout",
  "divider",
  "heading",
  "reference",
  // QU-imported read-only rich blocks — accepted so re-saving an imported
  // lesson doesn't reject its existing content.
  "lesson-hero",
  "step-group",
  "vocab",
  "recap",
  "cheatsheet",
]);

// Authoring types persisted on Lesson.kind. Validated at the boundary so an
// unknown value can never reach the DB.
const KNOWN_LESSON_KINDS = new Set<string>(["video", "reference", "written"]);

/** transcriptsJson: optional string; when present must be a JSON object
 *  { lang: [{t,text}] }. Empty string = none. */
function validateTranscriptsJson(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return "transcriptsJson must be a JSON string";
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return "transcriptsJson is not valid JSON";
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return "transcriptsJson must be an object of { lang: [{t,text}] }";
  }
  for (const v of Object.values(parsed as Record<string, unknown>)) {
    if (!Array.isArray(v)) return "each transcript language must be an array of lines";
  }
  return null;
}

/** quizJson: optional string; when present must be a JSON object with a
 *  non-empty `questions` array of { q, choices[], correct }. Empty string = none. */
function validateQuizJson(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return "quizJson must be a JSON string";
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return "quizJson is not valid JSON";
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return "quizJson must be an object { passThreshold?, questions[] }";
  }
  const questions = (parsed as { questions?: unknown }).questions;
  if (!Array.isArray(questions) || questions.length === 0) {
    return "quizJson.questions must be a non-empty array";
  }
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i] as Record<string, unknown>;
    if (!q || typeof q !== "object") return `quizJson.questions[${i}] must be an object`;
    if (typeof q.q !== "string" || !q.q.trim()) return `quizJson.questions[${i}].q must be a non-empty string`;
    if (!Array.isArray(q.choices) || q.choices.length < 2) return `quizJson.questions[${i}].choices needs >=2 options`;
    if (typeof q.correct !== "number" || q.correct < 0 || q.correct >= q.choices.length) {
      return `quizJson.questions[${i}].correct must index a choice`;
    }
  }
  return null;
}

/**
 * Validate the blocksJson string at the boundary. A malformed string used to
 * persist (201) and then silently render an empty lesson. Returns null when
 * valid (including when omitted) or an error message when malformed.
 */
function validateBlocksJson(value: unknown): string | null {
  if (value === undefined || value === null) return null; // optional — defaults applied later
  if (typeof value !== "string") return "blocksJson must be a JSON string";

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return "blocksJson is not valid JSON";
  }

  if (!Array.isArray(parsed)) return "blocksJson must be a JSON array of content blocks";

  for (let i = 0; i < parsed.length; i++) {
    const block = parsed[i];
    if (!block || typeof block !== "object" || Array.isArray(block)) {
      return `blocksJson[${i}] must be an object with { id, type, data }`;
    }
    const { id, type, data } = block as Record<string, unknown>;
    if (typeof id !== "string" || id.length === 0) {
      return `blocksJson[${i}].id must be a non-empty string`;
    }
    if (typeof type !== "string" || !KNOWN_BLOCK_TYPES.has(type)) {
      return `blocksJson[${i}].type must be one of: ${[...KNOWN_BLOCK_TYPES].join(", ")}`;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return `blocksJson[${i}].data must be an object`;
    }
  }

  return null;
}

// POST /api/admin/lessons — create a lesson
export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { moduleId, title, kind, contentType, videoUrl, embedUrl, richText, transcript, attachmentsJson, linkedCourseSlugs, blocksJson } = body;

  if (!moduleId || !title) {
    return NextResponse.json({ error: "moduleId and title are required" }, { status: 400 });
  }

  if (kind !== undefined && (typeof kind !== "string" || !KNOWN_LESSON_KINDS.has(kind))) {
    return NextResponse.json(
      { error: `kind must be one of: ${[...KNOWN_LESSON_KINDS].join(", ")}` },
      { status: 400 }
    );
  }

  const blocksError = validateBlocksJson(blocksJson);
  if (blocksError) {
    return NextResponse.json({ error: blocksError }, { status: 400 });
  }

  // Verify module exists
  const mod = await db.module.findUnique({ where: { id: moduleId } });
  if (!mod) {
    return NextResponse.json({ error: "Module not found" }, { status: 404 });
  }

  // Get the next position
  const lastLesson = await db.lesson.findFirst({
    where: { moduleId },
    orderBy: { position: "desc" },
  });
  const position = (lastLesson?.position ?? -1) + 1;

  const lesson = await db.lesson.create({
    data: {
      moduleId,
      title,
      position,
      kind: kind || "video",
      contentType: contentType || "video",
      videoUrl: videoUrl || null,
      embedUrl: embedUrl || null,
      richText: richText || "",
      transcript: transcript || "",
      attachmentsJson: attachmentsJson || "[]",
      linkedCourseSlugs: linkedCourseSlugs || "[]",
      blocksJson: blocksJson || "[]",
    },
  });

  return NextResponse.json(lesson, { status: 201 });
}

// PUT /api/admin/lessons — update a lesson
export async function PUT(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { id, ...fields } = body;

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  // Validate blocksJson at the boundary when present on update.
  if (fields.blocksJson !== undefined) {
    const blocksError = validateBlocksJson(fields.blocksJson);
    if (blocksError) {
      return NextResponse.json({ error: blocksError }, { status: 400 });
    }
  }

  // Validate lesson kind at the boundary when present on update.
  if (fields.kind !== undefined && (typeof fields.kind !== "string" || !KNOWN_LESSON_KINDS.has(fields.kind))) {
    return NextResponse.json(
      { error: `kind must be one of: ${[...KNOWN_LESSON_KINDS].join(", ")}` },
      { status: 400 }
    );
  }

  // Validate the v2 authoring fields at the boundary when present.
  const transcriptsError = validateTranscriptsJson(fields.transcriptsJson);
  if (transcriptsError) return NextResponse.json({ error: transcriptsError }, { status: 400 });
  const quizError = validateQuizJson(fields.quizJson);
  if (quizError) return NextResponse.json({ error: quizError }, { status: 400 });

  const allowedFields = ["title", "kind", "position", "contentType", "videoUrl", "embedUrl", "richText", "transcript", "attachmentsJson", "linkedCourseSlugs", "blocksJson", "thumbnail", "transcriptsJson", "quizJson"];
  const data: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (fields[key] !== undefined) {
      data[key] = fields[key];
    }
  }

  const lesson = await db.lesson.update({
    where: { id },
    data,
  });

  return NextResponse.json(lesson);
}

// DELETE /api/admin/lessons — delete a lesson
export async function DELETE(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  try {
    await db.lesson.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

