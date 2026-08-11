import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/*
  Health Score = weighted average of 4 signals (0-100):
  - Login recency (35%):   days since lastActiveAt
  - Progress velocity (30%): milestones completed / weeks since join
  - Engagement (25%):       posts + comments in last 30 days
  - Payment health (10%):   active + not past_due + not cancelAtPeriodEnd
*/

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function recencyScore(lastActiveAt: Date | null, now: Date): number {
  if (!lastActiveAt) return 0;
  const daysSince =
    (now.getTime() - lastActiveAt.getTime()) / (1000 * 60 * 60 * 24);
  // 0 days = 100, 7 days = 70, 14 days = 40, 30+ days = 0
  if (daysSince <= 1) return 100;
  if (daysSince <= 7) return Math.round(100 - (daysSince / 7) * 30);
  if (daysSince <= 14) return Math.round(70 - ((daysSince - 7) / 7) * 30);
  if (daysSince <= 30) return Math.round(40 - ((daysSince - 14) / 16) * 40);
  return 0;
}

function velocityScore(
  milestonesCompleted: number,
  weeksSinceJoin: number,
): number {
  if (weeksSinceJoin < 1) return milestonesCompleted > 0 ? 80 : 40;
  const rate = milestonesCompleted / weeksSinceJoin;
  // 1+ milestone/week = 100, 0.5 = 70, 0.25 = 50, 0 = 10
  return clamp(Math.round(rate * 100), 10, 100);
}

function engagementScore(postsLast30: number, commentsLast30: number): number {
  const total = postsLast30 + commentsLast30;
  // 10+ interactions = 100, 5 = 70, 2 = 40, 0 = 0
  if (total >= 10) return 100;
  if (total >= 5) return 70;
  if (total >= 2) return 40;
  if (total >= 1) return 20;
  return 0;
}

function paymentScore(
  hasActiveSub: boolean,
  isPastDue: boolean,
  isCanceling: boolean,
): number {
  if (!hasActiveSub) return 0;
  if (isPastDue) return 30;
  if (isCanceling) return 50;
  return 100;
}

// GET /api/cron/health-score — batch recalculate health scores
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const secret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  try {
    // Get all users who have ever had a subscription
    const users = await db.user.findMany({
      where: {
        subscriptions: { some: {} },
      },
      select: {
        id: true,
        lastActiveAt: true,
        createdAt: true,
        subscriptions: {
          where: { status: { in: ["active", "trialing", "past_due"] } },
          take: 1,
          select: {
            status: true,
            cancelAtPeriodEnd: true,
          },
        },
        milestoneProgress: {
          where: { completed: true },
          select: { id: true },
        },
      },
    });

    // Batch fetch recent community activity
    const recentPosts = await db.post.groupBy({
      by: ["authorId"],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
    });
    const recentComments = await db.comment.groupBy({
      by: ["authorId"],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
    });

    const postsByUser = new Map(
      recentPosts.map((p) => [p.authorId, p._count.id]),
    );
    const commentsByUser = new Map(
      recentComments.map((c) => [c.authorId, c._count.id]),
    );

    let updated = 0;

    // Process in batches of 50
    const BATCH_SIZE = 50;
    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      const updates = batch.map((user) => {
        const weeksSinceJoin = Math.max(
          1,
          (now.getTime() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24 * 7),
        );
        const activeSub = user.subscriptions[0];

        const recency = recencyScore(user.lastActiveAt, now);
        const velocity = velocityScore(
          user.milestoneProgress.length,
          weeksSinceJoin,
        );
        const engagement = engagementScore(
          postsByUser.get(user.id) ?? 0,
          commentsByUser.get(user.id) ?? 0,
        );
        const payment = paymentScore(
          !!activeSub,
          activeSub?.status === "past_due",
          activeSub?.cancelAtPeriodEnd ?? false,
        );

        const score = Math.round(
          recency * 0.35 +
            velocity * 0.3 +
            engagement * 0.25 +
            payment * 0.1,
        );

        return db.user.update({
          where: { id: user.id },
          data: {
            healthScore: clamp(score, 0, 100),
            lastHealthCalc: now,
          },
        });
      });

      await Promise.all(updates);
      updated += batch.length;
    }

    return NextResponse.json({
      ok: true,
      updated,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[cron/health-score] failed:", msg);
    return NextResponse.json(
      { error: "Health score calculation failed" },
      { status: 500 },
    );
  }
}

