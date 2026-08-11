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

function throttle(userId: string): NextResponse | null {
  const rl = checkRateLimit(`classroom-admin:modules:${userId}`, 60, 60_000);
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

const createSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
});

const updateSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
});

// POST /api/classroom/admin/modules — create a module.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const { courseId, title } = parsed.data;

  const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true } });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const last = await db.module.findFirst({
    where: { courseId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const position = (last?.position ?? -1) + 1;

  const module = await db.module.create({ data: { courseId, title, position } });
  await recordClassroomAudit(session.user.id, "module.create", "module", module.id, { courseId });
  return NextResponse.json(module, { status: 201 });
}

// PATCH /api/classroom/admin/modules — update a module.
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const body = await readJson(req);
  if (body === null) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error);
  const { id, title } = parsed.data;

  const data: Record<string, unknown> = {};
  if (title !== undefined) data.title = title;

  try {
    const module = await db.module.update({ where: { id }, data });
    await recordClassroomAudit(session.user.id, "module.update", "module", id, {
      fields: Object.keys(data),
    });
    return NextResponse.json(module);
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

// DELETE /api/classroom/admin/modules?id=... — hard delete (cascades lessons).
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return FORBIDDEN;
  const limited = throttle(session.user.id);
  if (limited) return limited;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  try {
    const mod = await db.module.findUnique({
      where: { id },
      select: {
        lessons: { select: { videoAssetId: true, pdfUrl: true, thumbnail: true, attachmentsJson: true } },
      },
    });
    if (!mod) return NextResponse.json({ error: "Module not found" }, { status: 404 });
    const assetIds = new Set<string>();
    for (const lesson of mod.lessons) {
      for (const assetId of referencedClassroomAssetIds(lesson)) assetIds.add(assetId);
    }
    await db.module.delete({ where: { id } });
    await recordClassroomAudit(session.user.id, "module.delete", "module", id);
    try {
      await deleteUnreferencedClassroomAssets(assetIds, session.user.id);
    } catch {
      // The module delete succeeded; orphan cleanup can be retried safely.
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

