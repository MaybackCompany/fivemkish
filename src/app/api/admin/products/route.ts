import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/products — list all products
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const products = await db.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { purchases: true } },
    },
  });

  return NextResponse.json(products);
}

// POST /api/admin/products — create a product
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { title, slug, description, price, type, deliveryType } = body;

  if (!title || !slug || price === undefined) {
    return NextResponse.json(
      { error: "title, slug, and price are required" },
      { status: 400 }
    );
  }

  // Check slug uniqueness
  const existing = await db.product.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { error: "A product with this slug already exists" },
      { status: 409 }
    );
  }

  const product = await db.product.create({
    data: {
      title,
      slug,
      description: description ?? "",
      price: Math.round(price),
      type: type ?? "course",
      deliveryType: deliveryType ?? "instant",
    },
  });

  return NextResponse.json(product, { status: 201 });
}

// PUT /api/admin/products — update a product
export async function PUT(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { id, ...updates } = body;

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const existing = await db.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  // Only allow safe fields to be updated (prevent mass assignment)
  const allowedFields = [
    "title", "slug", "description", "price", "currency",
    "imageUrl", "type", "deliveryType", "featuresJson", "isActive",
  ];
  const filtered = Object.fromEntries(
    Object.entries(updates).filter(([k]) => allowedFields.includes(k))
  );

  const product = await db.product.update({
    where: { id },
    data: filtered,
  });

  return NextResponse.json(product);
}

// DELETE /api/admin/products — delete a product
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
    // Revoke dependent access grants before delete so they don't linger as
    // rows that grant nothing. (The schema's onDelete: SetNull also nulls the
    // link at the DB layer; this makes the cleanup explicit and auditable.)
    await db.accessGrant.updateMany({
      where: { productId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await db.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

