import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// GET /api/admin/search?q= — global admin search for the command palette.
// Same queries as /admin/search, returned as JSON.
export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) {
    return NextResponse.json({ users: [], leads: [], articles: [] });
  }

  const [users, leads, articles] = await Promise.all([
    db.user.findMany({
      where: {
        OR: [
          { email: { contains: q } },
          { displayName: { contains: q } },
          { name: { contains: q } },
        ],
      },
      select: { id: true, email: true, displayName: true, role: true },
      take: 6,
    }),
    db.lead.findMany({
      where: {
        OR: [
          { email: { contains: q } },
          { name: { contains: q } },
          { message: { contains: q } },
        ],
      },
      select: { id: true, email: true, stage: true, source: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.blogArticle.findMany({
      where: { OR: [{ title: { contains: q } }, { slug: { contains: q } }] },
      select: { id: true, title: true, status: true },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
  ]);

  return NextResponse.json({ users, leads, articles });
}

