import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/cancel-stats — cancel feedback stats for last 30 days
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const feedback = await db.cancelFeedback.findMany({
      where: {
        createdAt: { gte: thirtyDaysAgo },
      },
      include: {
        subscription: {
          select: {
            status: true,
            hasPaused: true,
          },
        },
      },
    });

    // Group by reason
    const byReason: Record<
      string,
      {
        reason: string;
        count: number;
        cancelled: number;
        downgraded: number;
        paused: number;
        retained: number;
      }
    > = {};

    for (const fb of feedback) {
      if (!byReason[fb.reason]) {
        byReason[fb.reason] = {
          reason: fb.reason,
          count: 0,
          cancelled: 0,
          downgraded: 0,
          paused: 0,
          retained: 0,
        };
      }

      const entry = byReason[fb.reason];
      entry.count++;

      const subStatus = fb.subscription.status;
      if (fb.acceptedOffer) {
        entry.retained++;
      } else if (fb.subscription.hasPaused || subStatus === "paused") {
        entry.paused++;
      } else if (subStatus === "canceled") {
        entry.cancelled++;
      } else {
        // active/trialing after cancel flow = retained or downgraded
        entry.retained++;
      }
    }

    const stats = Object.values(byReason).sort((a, b) => b.count - a.count);

    const totalCount = stats.reduce((sum, s) => sum + s.count, 0);
    const totalSaved = stats.reduce(
      (sum, s) => sum + s.downgraded + s.paused + s.retained,
      0,
    );
    const saveRate = totalCount > 0 ? totalSaved / totalCount : 0;

    return NextResponse.json({ stats, totalCount, totalSaved, saveRate });
  } catch (error) {
    console.error("Failed to fetch cancel stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch cancel stats" },
      { status: 500 },
    );
  }
}

