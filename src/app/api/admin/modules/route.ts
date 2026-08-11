import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";

// POST /api/admin/modules — create a module in a course
export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { courseId, title } = body;

  if (!courseId || !title) {
    return NextResponse.json({ error: "courseId and title are required" }, { status: 400 });
  }

  // Verify course exists
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  // Get the next position
  const lastModule = await db.module.findFirst({
    where: { courseId },
    orderBy: { position: "desc" },
  });
  const position = (lastModule?.position ?? -1) + 1;

  const module = await db.module.create({
    data: { courseId, title, position },
  });

  return NextResponse.json(module, { status: 201 });
}

// PUT /api/admin/modules — update a module
export async function PUT(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { id, title, position } = body;

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (title !== undefined) data.title = title;
  if (position !== undefined) data.position = position;

  const module = await db.module.update({
    where: { id },
    data,
  });

  return NextResponse.json(module);
}

// DELETE /api/admin/modules — delete a module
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
    await db.module.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

