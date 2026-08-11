import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/at-risk-users — active subscribers inactive > 7 days
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const users = await db.user.findMany({
      where: {
        subscriptions: {
          some: { status: "active" },
        },
        OR: [
          { lastActiveAt: { lt: sevenDaysAgo } },
          { lastActiveAt: null },
        ],
      },
      select: {
        id: true,
        displayName: true,
        email: true,
        selectedPath: true,
        lastActiveAt: true,
        subscriptions: {
          where: { status: "active" },
          take: 1,
          select: {
            tier: { select: { name: true } },
          },
        },
        milestoneProgress: {
          where: { completed: true },
          select: { id: true },
        },
      },
      orderBy: { lastActiveAt: "asc" },
      take: 50,
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Failed to fetch at-risk users:", error);
    return NextResponse.json(
      { error: "Failed to fetch at-risk users" },
      { status: 500 },
    );
  }
}

