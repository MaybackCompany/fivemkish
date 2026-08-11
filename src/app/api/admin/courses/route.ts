import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";

// GET /api/admin/courses — list all courses (admin)
export async function GET() {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const courses = await db.course.findMany({
    orderBy: { position: "asc" },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: { orderBy: { position: "asc" } },
        },
      },
    },
  });

  return NextResponse.json(courses);
}

// POST /api/admin/courses — create a course
export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { title, slug, description, coverImage, permissionLevel, published, kind,
    metaTitle, metaDescription, metaKeywords, canonicalUrl, ogImage, indexable, hidden } = body;

  if (!title || !slug) {
    return NextResponse.json({ error: "Title and slug are required" }, { status: 400 });
  }

  if (kind !== undefined && kind !== "video" && kind !== "written") {
    return NextResponse.json({ error: 'kind must be "video" or "written"' }, { status: 400 });
  }

  // Get the next position
  const lastCourse = await db.course.findFirst({ orderBy: { position: "desc" } });
  const position = (lastCourse?.position ?? -1) + 1;

  const course = await db.course.create({
    data: {
      title,
      slug,
      description: description || "",
      coverImage: coverImage || null,
      permissionLevel: permissionLevel ?? 1,
      published: published ?? false,
      kind: kind || "video",
      position,
      metaTitle: metaTitle || null,
      metaDescription: metaDescription || null,
      metaKeywords: metaKeywords || null,
      canonicalUrl: canonicalUrl || null,
      ogImage: ogImage || null,
      indexable: indexable ?? true,
      hidden: hidden ?? false,
    },
  });

  return NextResponse.json(course, { status: 201 });
}

