import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";
import {
  deleteUnreferencedClassroomAssets,
  referencedClassroomAssetIds,
} from "@/lib/classroom-forge/asset-cleanup";

const FORBIDDEN = NextResponse.json({ error: "Forbidden" }, { status: 403 });

/** Per-admin write throttle (Kishi-only surface, so key on the user id). */
function throttle(userId: string): NextResponse | null {
  const rl = checkRateLimit(`classroom-admin:courses:${userId}`, 60, 60_000);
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

const courseKind = z.enum(["video", "written"]);

// Free-form catalog tags: up to 12 short strings, each <=40 chars after trimming.
// Persisted as a JSON string in `Course.tags`.
const tagsSchema = z.array(z.string().trim().min(1).max(40)).max(12);

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9-]+$/, "slug must be lowercase letters, numbers, and dashes"),
  description: z.string().max(5000).optional(),
  coverImage: z.string().max(2000).optional(),
  category: z.string().max(100).optional(),
  level: z.string().max(100).optional(),
  permissionLevel: z.number().int().min(0).max(5).optional(),
  kind: courseKind.optional(),
  tags: tagsSchema.optional(),
  durationSeconds: z.number().int().min(0).max(3600000).optional(),
});

const updateSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  coverImage: z.string().max(2000).nullable().optional(),
  category: z.string().max(100).optional(),
  level: z.string().max(100).optional(),
  permissionLevel: z.number().int().min(0).max(5).optional(),
  kind: courseKind.optional(),
  tags: tagsSchema.optional(),
  badge: z.string().trim().max(40).optional(),
  durationSeconds: z.number().int().min(0).max(3600000).optional(),
});

function invalid(error: z.ZodError): NextResponse {
  return NextResponse.json(
    { error: error.issues[0]?.message ?? "Invalid input" },
    { status: 400 },
  );
}

// POST /api/classroom/admin/courses — create a course (always unpublished; use
// the publish route, which enforces the thumbnail gate).
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  const existing = await db.course.findUnique({ where: { slug: input.slug }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "A course with that slug already exists" }, { status: 409 });

  const last = await db.course.findFirst({ orderBy: { position: "desc" }, select: { position: true } });
  const position = (last?.position ?? -1) + 1;

  const course = await db.course.create({
    data: {
      title: input.title,
      slug: input.slug,
      description: input.description ?? "",
      coverImage: input.coverImage ?? null,
      category: input.category ?? "",
      level: input.level ?? "",
      permissionLevel: input.permissionLevel ?? 1,
      kind: input.kind ?? "video",
      tags: JSON.stringify(input.tags ?? []),
      published: false,
      position,
      durationSeconds: input.durationSeconds ?? 0,
    },
  });

  await recordClassroomAudit(session.user.id, "course.create", "course", course.id, {
    slug: course.slug,
  });
  return NextResponse.json(course, { status: 201 });
}

// PATCH /api/classroom/admin/courses — update editable course fields.
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const { courseId, ...fields } = parsed.data;

  const data: Record<string, unknown> = {};
  if (fields.title !== undefined) data.title = fields.title;
  if (fields.description !== undefined) data.description = fields.description;
  if (fields.coverImage !== undefined) data.coverImage = fields.coverImage;
  if (fields.category !== undefined) data.category = fields.category;
  if (fields.level !== undefined) data.level = fields.level;
  if (fields.permissionLevel !== undefined) data.permissionLevel = fields.permissionLevel;
  if (fields.kind !== undefined) data.kind = fields.kind;
  if (fields.tags !== undefined) data.tags = JSON.stringify(fields.tags);
  if (fields.badge !== undefined) data.badge = fields.badge;
  if (fields.durationSeconds !== undefined) data.durationSeconds = fields.durationSeconds;

  try {
    const before = await db.course.findUnique({
      where: { id: courseId },
      select: { coverImage: true },
    });
    if (!before) return NextResponse.json({ error: "Course not found" }, { status: 404 });
    const course = await db.course.update({ where: { id: courseId }, data });
    await recordClassroomAudit(session.user.id, "course.update", "course", courseId, {
      fields: Object.keys(data),
    });
    if (before.coverImage !== course.coverImage) {
      const beforeIds = referencedClassroomAssetIds({
        videoAssetId: null,
        pdfUrl: null,
        thumbnail: before.coverImage,
        attachmentsJson: "",
      });
      const afterIds = referencedClassroomAssetIds({
        videoAssetId: null,
        pdfUrl: null,
        thumbnail: course.coverImage,
        attachmentsJson: "",
      });
      const cleanupIds = [...beforeIds].filter((assetId) => !afterIds.has(assetId));
      if (cleanupIds.length > 0) {
        try {
          await deleteUnreferencedClassroomAssets(cleanupIds, session.user.id);
        } catch {
          // The course update is authoritative; orphan cleanup can be retried.
        }
      }
    }
    return NextResponse.json(course);
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

// DELETE /api/classroom/admin/courses?courseId=... — soft delete (archive).
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const params = new URL(req.url).searchParams;
  const courseId = params.get("courseId");
  const hardDelete = params.get("hard") === "true";
  if (!courseId) return NextResponse.json({ error: "courseId is required" }, { status: 400 });

  try {
    if (hardDelete) {
      const course = await db.course.findUnique({
        where: { id: courseId },
        select: {
          archivedAt: true,
          slug: true,
          coverImage: true,
          modules: {
            select: {
              lessons: {
                select: { videoAssetId: true, pdfUrl: true, thumbnail: true, attachmentsJson: true },
              },
            },
          },
        },
      });
      if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
      if (!course.archivedAt) {
        return NextResponse.json(
          { error: "Archive the course before deleting it permanently" },
          { status: 409 },
        );
      }

      const assetIds = new Set<string>();
      for (const assetId of referencedClassroomAssetIds({
        videoAssetId: null,
        pdfUrl: null,
        thumbnail: course.coverImage,
        attachmentsJson: "",
      })) assetIds.add(assetId);
      for (const mod of course.modules) {
        for (const lesson of mod.lessons) {
          for (const assetId of referencedClassroomAssetIds(lesson)) assetIds.add(assetId);
        }
      }
      await db.course.delete({ where: { id: courseId } });
      await recordClassroomAudit(session.user.id, "course.delete", "course", courseId, {
        slug: course.slug,
        permanent: true,
      });
      try {
        await deleteUnreferencedClassroomAssets(assetIds, session.user.id);
      } catch {
        // The course delete succeeded; orphan cleanup can be retried safely.
      }
      return NextResponse.json({ success: true });
    }

    await db.course.update({
      where: { id: courseId },
      data: { archivedAt: new Date(), published: false },
    });
    await recordClassroomAudit(session.user.id, "course.archive", "course", courseId, {
      via: "delete",
    });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

