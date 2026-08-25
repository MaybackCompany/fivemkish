import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/tickets — admin list of all service tickets with user + product
// context. Supports ?status=pending|in_progress|completed|cancelled (optional).

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const where = status ? { status } : {};

  const [tickets, groupedCounts] = await Promise.all([
    db.serviceTicket.findMany({
      where,
      include: {
        product: {
          select: {
            slug: true,
            title: true,
            pathTag: true,
            deliveryChannel: true,
            price: true,
          },
        },
        user: {
          select: { id: true, email: true, displayName: true },
        },
      },
      orderBy: [{ status: "asc" }, { openedAt: "desc" }],
    }),
    // Counts intentionally ignore the active status filter so every tab remains
    // truthful while the operator is viewing a filtered result set.
    db.serviceTicket.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts: Record<string, number> = {
    pending: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const row of groupedCounts) {
    counts[row.status] = row._count._all;
  }

  return NextResponse.json({
    tickets,
    counts,
    total: Object.values(counts).reduce((sum, count) => sum + count, 0),
  });
}
