import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { articleToBlocks } from "@/lib/blog-blocks/from-markdown";

type Params = { params: Promise<{ id: string }> };

// POST /api/admin/blog/[id]/convert-to-blocks
// Convert a single article's legacy markdown/JSON columns into the block-model
// `blocksJson` and persist it. The markdown columns are left intact as backup.
// Admin-guarded with the same gate as the rest of /api/admin/blog/[id].
export async function POST(_req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const blocks = articleToBlocks(article);
  await db.blogArticle.update({
    where: { id },
    data: { blocksJson: JSON.stringify(blocks) },
  });

  return NextResponse.json({ blocks });
}

