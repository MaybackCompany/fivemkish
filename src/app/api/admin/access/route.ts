import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity-log";

// GET /api/admin/access — list access grants (paginated, filterable)
export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, parseInt(searchParams.get("limit") ?? "20", 10));
  const userId = searchParams.get("userId");

  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;

  const [rawGrants, total] = await Promise.all([
    db.accessGrant.findMany({
      where,
      orderBy: { grantedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.accessGrant.count({ where }),
  ]);

  // Resolve user/course/product names for display
  const userIds = [...new Set(rawGrants.map((g) => g.userId))];
  const courseIds = [...new Set(rawGrants.map((g) => g.courseId).filter(Boolean))] as string[];
  const productIds = [...new Set(rawGrants.map((g) => g.productId).filter(Boolean))] as string[];

  const [users, courses, products] = await Promise.all([
    userIds.length > 0 ? db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, displayName: true, email: true } }) : [],
    courseIds.length > 0 ? db.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, title: true } }) : [],
    productIds.length > 0 ? db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, title: true } }) : [],
  ]);

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
  const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

  const grants = rawGrants.map((g) => ({
    ...g,
    user: userMap[g.userId] ?? null,
    course: g.courseId ? courseMap[g.courseId] ?? null : null,
    product: g.productId ? productMap[g.productId] ?? null : null,
  }));

  return NextResponse.json({
    grants,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// POST /api/admin/access — grant access to a user
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { identifier, courseId, productId, grantedBy } = body as {
    identifier: string; // userId, email, or username
    courseId?: string;
    productId?: string;
    grantedBy?: string;
  };

  if (!identifier) {
    return NextResponse.json(
      { error: "identifier (userId, email, or username) is required" },
      { status: 400 }
    );
  }

  if (!courseId && !productId) {
    return NextResponse.json(
      { error: "courseId or productId is required" },
      { status: 400 }
    );
  }

  // Create-time existence validation: a grant pointing at a non-existent
  // course/product becomes an orphan the moment it is written (the Client360
  // orphan-grant crash pattern). Reject before create.
  if (courseId) {
    const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 400 });
    }
  }
  if (productId) {
    const product = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 400 });
    }
  }

  // Find user by id, email, or username
  let user = await db.user.findUnique({ where: { id: identifier } });
  if (!user) {
    user = await db.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier },
        ],
      },
    });
  }

  if (!user) {
    return NextResponse.json(
      { error: "No user found matching that identifier" },
      { status: 404 }
    );
  }

  // Check for existing active grant
  const existing = await db.accessGrant.findFirst({
    where: {
      userId: user.id,
      courseId: courseId ?? null,
      productId: productId ?? null,
      revokedAt: null,
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "User already has this access" },
      { status: 409 }
    );
  }

  const grant = await db.accessGrant.create({
    data: {
      userId: user.id,
      courseId: courseId ?? null,
      productId: productId ?? null,
      grantedBy: grantedBy ?? "manual",
    },
  });

  await logActivity({
    userId: user.id,
    actorUserId: session.user.id,
    type: "access_grant",
    title: courseId ? "Course access granted by admin" : "Product access granted by admin",
    meta: { courseId: courseId ?? null, productId: productId ?? null },
  });

  return NextResponse.json({ grant, userName: user.displayName }, { status: 201 });
}

// DELETE /api/admin/access — revoke access
export async function DELETE(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  try {
    const grant = await db.accessGrant.update({
      where: { id },
      data: { revokedAt: new Date() },
      select: { userId: true, courseId: true, productId: true },
    });
    await logActivity({
      userId: grant.userId,
      actorUserId: session.user.id,
      type: "access_revoke",
      title: grant.courseId ? "Course access revoked by admin" : "Product access revoked by admin",
      meta: { courseId: grant.courseId, productId: grant.productId },
    });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Revoke failed" }, { status: 500 });
  }
}

