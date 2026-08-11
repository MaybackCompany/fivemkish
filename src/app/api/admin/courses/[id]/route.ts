import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";

// PUT /api/admin/courses/[id] — update a course
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  // Course kind decides where it surfaces: "video" -> Classroom theater,
  // "written" -> Library (QU rich-block design). Validate at the boundary.
  if (body.kind !== undefined && body.kind !== "video" && body.kind !== "written") {
    return NextResponse.json({ error: 'kind must be "video" or "written"' }, { status: 400 });
  }

  const allowedFields = ["title", "slug", "description", "coverImage", "permissionLevel", "position", "published", "kind", "category", "level", "metaTitle", "metaDescription", "metaKeywords", "canonicalUrl", "ogImage", "indexable", "hidden"];
  const data: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (body[key] !== undefined) {
      data[key] = body[key];
    }
  }

  try {
    const course = await db.course.update({
      where: { id },
      data,
    });
    return NextResponse.json(course);
  } catch {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }
}

// DELETE /api/admin/courses/[id] — delete a course
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    // Revoke dependent access grants before delete so they don't linger as
    // rows that grant nothing. (The schema's onDelete: SetNull also nulls the
    // link at the DB layer; this makes the cleanup explicit and auditable.)
    await db.accessGrant.updateMany({
      where: { courseId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await db.course.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }
}

