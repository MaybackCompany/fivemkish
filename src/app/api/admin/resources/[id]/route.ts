import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { slugify } from "@/lib/resource-access";

const KINDS = ["link", "template", "file"] as const;

function clampLevel(n: unknown): number {
  const v = typeof n === "number" ? n : Number.parseInt(String(n), 10);
  if (Number.isNaN(v)) return 1;
  return Math.min(5, Math.max(0, v));
}

// PATCH /api/admin/resources/[id] — partial update (admin)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const existing = await db.resource.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim();
  if (typeof body.description === "string") data.description = body.description || null;
  if (KINDS.includes(body.kind)) data.kind = body.kind;
  if (typeof body.externalUrl === "string") data.externalUrl = body.externalUrl.trim() || null;
  if (typeof body.thumbnailUrl === "string") data.thumbnailUrl = body.thumbnailUrl.trim() || null;
  if (body.permissionLevel !== undefined) data.permissionLevel = clampLevel(body.permissionLevel);
  if (body.productId !== undefined) data.productId = body.productId ? String(body.productId) : null;
  if (body.published !== undefined) data.published = Boolean(body.published);
  if (body.categoryId !== undefined) data.categoryId = body.categoryId ? String(body.categoryId) : null;
  // Category by name (upsert) when no explicit id — mirrors POST so the edit
  // form's free-text/datalist Category field actually persists on update.
  const categoryName = body.categoryName ? String(body.categoryName).trim() : "";
  if (data.categoryId === undefined && categoryName) {
    const catSlug = slugify(categoryName);
    const cat = await db.resourceCategory.upsert({
      where: { slug: catSlug },
      update: {},
      create: { name: categoryName, slug: catSlug, emoji: body.categoryEmoji ? String(body.categoryEmoji) : null },
    });
    data.categoryId = cat.id;
  }
  if (typeof body.slug === "string" && body.slug.trim()) {
    const slug = slugify(body.slug);
    const clash = await db.resource.findFirst({ where: { slug, NOT: { id } } });
    if (clash) return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
    data.slug = slug;
  }

  const updated = await db.resource.update({ where: { id }, data });
  return NextResponse.json(updated);
}

// DELETE /api/admin/resources/[id] (admin)
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const existing = await db.resource.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.resource.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

