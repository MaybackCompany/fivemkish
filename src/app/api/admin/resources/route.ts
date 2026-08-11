import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { slugify } from "@/lib/resource-access";

const KINDS = ["link", "template", "file"] as const;
type Kind = (typeof KINDS)[number];

function clampLevel(n: unknown): number {
  const v = typeof n === "number" ? n : Number.parseInt(String(n ?? 1), 10);
  if (Number.isNaN(v)) return 1;
  return Math.min(5, Math.max(0, v));
}

// GET /api/admin/resources — list (admin)
export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const resources = await db.resource.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    include: { category: true },
  });
  return NextResponse.json(resources);
}

// POST /api/admin/resources — create (admin)
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  const kind: Kind = KINDS.includes(body.kind) ? body.kind : "link";
  const externalUrl = body.externalUrl ? String(body.externalUrl).trim() : null;

  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  if ((kind === "link" || kind === "template") && !externalUrl) {
    return NextResponse.json({ error: "A URL is required for links and templates" }, { status: 400 });
  }

  const slug = body.slug ? slugify(String(body.slug)) : slugify(title);
  if (!slug) return NextResponse.json({ error: "Could not derive a slug" }, { status: 400 });

  const existing = await db.resource.findUnique({ where: { slug } });
  if (existing) return NextResponse.json({ error: "A resource with this slug already exists" }, { status: 409 });

  // Optional category by name (upsert) or explicit id.
  let categoryId: string | null = body.categoryId ? String(body.categoryId) : null;
  const categoryName = body.categoryName ? String(body.categoryName).trim() : "";
  if (!categoryId && categoryName) {
    const catSlug = slugify(categoryName);
    const cat = await db.resourceCategory.upsert({
      where: { slug: catSlug },
      update: {},
      create: { name: categoryName, slug: catSlug, emoji: body.categoryEmoji ? String(body.categoryEmoji) : null },
    });
    categoryId = cat.id;
  }

  const last = await db.resource.findFirst({ orderBy: { position: "desc" }, select: { position: true } });

  const resource = await db.resource.create({
    data: {
      title,
      slug,
      description: body.description ? String(body.description) : null,
      kind,
      externalUrl,
      thumbnailUrl: body.thumbnailUrl ? String(body.thumbnailUrl) : null,
      permissionLevel: clampLevel(body.permissionLevel),
      productId: body.productId ? String(body.productId) : null,
      published: Boolean(body.published),
      categoryId,
      position: (last?.position ?? -1) + 1,
      createdById: session.user?.id ?? null,
    },
  });

  return NextResponse.json(resource, { status: 201 });
}

