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

  const tickets = await db.serviceTicket.findMany({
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
  });

  return NextResponse.json({ tickets });
}

