import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";
import { normalizeWebsiteEmbedUrl } from "@/lib/classroom-forge/media";
import {
  deleteUnreferencedClassroomAssets,
  ownedClassroomAssetIds,
  referencedClassroomAssetIds,
} from "@/lib/classroom-forge/asset-cleanup";
import { sanitizeHtml } from "@/lib/sanitize";

const FORBIDDEN = NextResponse.json({ error: "Forbidden" }, { status: 403 });

function throttle(userId: string): NextResponse | null {
  const rl = checkRateLimit(`classroom-admin:lessons:${userId}`, 60, 60_000);
  if (rl.allowed) return null;
  return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
  );
}

async function readJson(req: NextRequest): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

function invalid(error: z.ZodError): NextResponse {
  return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
}

const lessonKind = z.enum(["video", "reference", "written"]);
const contentType = z.enum(["video", "embed", "text", "pdf", "quiz", "code"]);

/** attachmentsJson must be a JSON array string when supplied. */
const attachmentsJson = z
  .string()
  .max(20000)
  .refine((value) => {
    try {
      return Array.isArray(JSON.parse(value));
    } catch {
      return false;
    }
  }, "attachmentsJson must be a JSON array string");

/** blocksJson must be a JSON array string of content blocks when supplied. */
const blocksJson = z
  .string()
  .max(500000)
  .refine((value) => {
    try {
      return Array.isArray(JSON.parse(value));
    } catch {
      return false;
    }
  }, "blocksJson must be a JSON array string");

/** transcriptsJson must be empty or a JSON object ({lang:[{t,text}]}) when supplied. */
const transcriptsJson = z
  .string()
  .max(500000)
  .refine((value) => {
    if (value.trim() === "") return true;
    try {
      const parsed: unknown = JSON.parse(value);
      return !!parsed && typeof parsed === "object" && !Array.isArray(parsed);
    } catch {
      return false;
    }
  }, "transcriptsJson must be empty or a JSON object");

// NOTE: Lesson has no `description` column (body content lives in richText /
// blocksJson), so it is intentionally not part of the writable field set.
const editableFields = {
  title: z.string().trim().min(1).max(300).optional(),
  published: z.boolean().optional(),
  richText: z.string().max(200000).optional(),
  kind: lessonKind.optional(),
  contentType: contentType.optional(),
  videoUrl: z.string().max(2000).nullable().optional(),
  embedUrl: z.string().max(2000).nullable().optional(),
  pdfUrl: z.string().max(2000).nullable().optional(),
  codeLanguage: z.string().trim().min(1).max(40).optional(),
  codeContent: z.string().max(500000).optional(),
  videoAssetId: z.string().max(200).nullable().optional(),
  thumbnail: z.string().max(2000).nullable().optional(),
  attachmentsJson: attachmentsJson.optional(),
  // Rich lesson body: structured content blocks + transcript, authored by the
  // Kishi CMS and rendered by the forge lesson workspace.
  blocksJson: blocksJson.optional(),
  transcript: z.string().max(500000).optional(),
  transcriptsJson: transcriptsJson.optional(),
  durationSeconds: z.number().int().min(0).max(360000).nullable().optional(),
};

const createSchema = z.object({
  moduleId: z.string().min(1),
  ...editableFields,
  title: z.string().trim().min(1).max(300),
});

const updateSchema = z.object({
  id: z.string().min(1),
  ...editableFields,
});

type EditableKey = keyof typeof editableFields;
const EDITABLE_KEYS: EditableKey[] = [
  "title",
  "published",
  "richText",
  "kind",
  "contentType",
  "videoUrl",
  "embedUrl",
  "pdfUrl",
  "codeLanguage",
  "codeContent",
  "videoAssetId",
  "thumbnail",
  "attachmentsJson",
  "blocksJson",
  "transcript",
  "transcriptsJson",
  "durationSeconds",
];

function clearIncompatibleContent(
  fields: Record<string, unknown>,
  nextType: z.infer<typeof contentType>,
): Record<string, unknown> {
  const next = { ...fields };
  if (nextType !== "video") {
    next.videoUrl = null;
    next.videoAssetId = null;
  }
  if (nextType !== "embed") next.embedUrl = null;
  if (nextType !== "pdf") next.pdfUrl = null;
  if (nextType !== "code") {
    next.codeContent = "";
    next.codeLanguage = "lua";
  }
  return next;
}

// POST /api/classroom/admin/lessons — create a lesson.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const duplicateSchema = z.object({ duplicateId: z.string().min(1) });
  const duplicate = duplicateSchema.safeParse(body);
  if (duplicate.success) {
    const source = await db.lesson.findUnique({ where: { id: duplicate.data.duplicateId } });
    if (!source) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    const last = await db.lesson.findFirst({
      where: { moduleId: source.moduleId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const lesson = await db.lesson.create({
      data: {
        moduleId: source.moduleId,
        title: `${source.title} copy`,
        slug: null,
        position: (last?.position ?? -1) + 1,
        published: false,
        kind: source.kind,
        contentType: source.contentType,
        videoUrl: source.videoUrl,
        embedUrl: source.embedUrl,
        richText: source.richText,
        transcript: source.transcript,
        attachmentsJson: source.attachmentsJson,
        linkedCourseSlugs: source.linkedCourseSlugs,
        blocksJson: source.blocksJson,
        transcriptsJson: source.transcriptsJson,
        quizJson: source.quizJson,
        thumbnail: source.thumbnail,
        videoAssetId: source.videoAssetId,
        pdfUrl: source.pdfUrl,
        codeLanguage: source.codeLanguage,
        codeContent: source.codeContent,
        durationSeconds: source.durationSeconds,
      },
    });
    await recordClassroomAudit(session.user.id, "lesson.duplicate", "lesson", lesson.id, {
      sourceId: source.id,
    });
    return NextResponse.json(lesson, { status: 201 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const { moduleId, ...parsedFields } = parsed.data;
  const fields = clearIncompatibleContent(
    parsedFields,
    parsedFields.contentType ?? "video",
  ) as typeof parsedFields;
  if (fields.embedUrl) {
    const normalized = normalizeWebsiteEmbedUrl(fields.embedUrl);
    if (!normalized) return NextResponse.json({ error: "Use a public HTTPS website URL or iframe." }, { status: 400 });
    fields.embedUrl = normalized;
  }
  if (fields.richText !== undefined) fields.richText = sanitizeHtml(fields.richText);

  const mod = await db.module.findUnique({ where: { id: moduleId }, select: { id: true } });
  if (!mod) return NextResponse.json({ error: "Module not found" }, { status: 404 });

  const last = await db.lesson.findFirst({
    where: { moduleId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const position = (last?.position ?? -1) + 1;

  const lesson = await db.lesson.create({
    data: {
      moduleId,
      position,
      published: false,
      title: fields.title,
      kind: fields.kind ?? "video",
      contentType: fields.contentType ?? "video",
      videoUrl: fields.videoUrl ?? null,
      embedUrl: fields.embedUrl ?? null,
      pdfUrl: fields.pdfUrl ?? null,
      codeLanguage: fields.codeLanguage ?? "lua",
      codeContent: fields.codeContent ?? "",
      videoAssetId: fields.videoAssetId ?? null,
      thumbnail: fields.thumbnail ?? null,
      richText: fields.richText ?? "",
      attachmentsJson: fields.attachmentsJson ?? "[]",
      blocksJson: fields.blocksJson ?? "[]",
      transcript: fields.transcript ?? "",
      transcriptsJson: fields.transcriptsJson ?? "",
      durationSeconds: fields.durationSeconds ?? null,
    },
  });

  await recordClassroomAudit(session.user.id, "lesson.create", "lesson", lesson.id, { moduleId });
  return NextResponse.json(lesson, { status: 201 });
}

// PATCH /api/classroom/admin/lessons — update editable lesson fields.
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const { id } = parsed.data;
  if (parsed.data.embedUrl) {
    const normalized = normalizeWebsiteEmbedUrl(parsed.data.embedUrl);
    if (!normalized) return NextResponse.json({ error: "Use a public HTTPS website URL or iframe." }, { status: 400 });
    parsed.data.embedUrl = normalized;
  }
  if (parsed.data.richText !== undefined) parsed.data.richText = sanitizeHtml(parsed.data.richText);

  let data: Record<string, unknown> = {};
  for (const key of EDITABLE_KEYS) {
    const value = parsed.data[key];
    if (value !== undefined) data[key] = value;
  }
  if (parsed.data.contentType) data = clearIncompatibleContent(data, parsed.data.contentType);
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No editable fields provided" }, { status: 400 });
  }

  try {
    const before = await db.lesson.findUnique({
      where: { id },
      select: { videoAssetId: true, pdfUrl: true, thumbnail: true, attachmentsJson: true },
    });
    if (!before) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    const lesson = await db.lesson.update({ where: { id }, data });
    await recordClassroomAudit(session.user.id, "lesson.update", "lesson", id, {
      fields: Object.keys(data),
    });
    const beforeIds = referencedClassroomAssetIds(before);
    const afterIds = referencedClassroomAssetIds(lesson);
    const cleanupIds = new Set([
      ...[...beforeIds].filter((assetId) => !afterIds.has(assetId)),
      ...(await ownedClassroomAssetIds(id)),
    ]);
    if (cleanupIds.size > 0) {
      try {
        await deleteUnreferencedClassroomAssets(cleanupIds, session.user.id);
      } catch {
        // The lesson save is authoritative; orphan cleanup can be retried safely.
      }
    }
    return NextResponse.json(lesson);
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

// DELETE /api/classroom/admin/lessons?id=... — hard delete.
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  try {
    const lesson = await db.lesson.findUnique({
      where: { id },
      select: { videoAssetId: true, pdfUrl: true, thumbnail: true, attachmentsJson: true },
    });
    if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    const assetIds = new Set([
      ...referencedClassroomAssetIds(lesson),
      ...(await ownedClassroomAssetIds(id)),
    ]);
    await db.lesson.delete({ where: { id } });
    await recordClassroomAudit(session.user.id, "lesson.delete", "lesson", id);
    try {
      await deleteUnreferencedClassroomAssets(assetIds, session.user.id);
    } catch {
      // The lesson delete succeeded; orphan cleanup can be retried safely.
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

