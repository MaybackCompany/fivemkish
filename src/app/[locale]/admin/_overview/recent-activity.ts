import { db } from "@/lib/db";
import { formatMinorUnits } from "@/lib/pricing-matrix";

/**
 * One row in the admin "Recent member activity" feed: a merged view over
 * ActivityLog (plan changes, access grants, seat events) and recent completed
 * Purchases. Member = display name, Event = human sentence, Plan = current tier
 * name (empty when free), When = relative-time string built at render.
 */
export interface ActivityRow {
  id: string;
  member: string;
  event: string;
  /** Current tier name, or null when the member has no active paid plan. */
  plan: string | null;
  createdAt: Date;
}

const FEED_SIZE = 10;

function displayName(user: {
  displayName: string;
  name: string | null;
  username: string;
  email: string | null;
}): string {
  return (
    user.displayName.trim() ||
    (user.name ?? "").trim() ||
    user.username.trim() ||
    user.email ||
    "Member"
  );
}

/**
 * Builds the merged recent-activity feed server-side. Pulls a small window from
 * each source, attaches each member's current active tier, merges, sorts by
 * recency, and returns the most recent rows.
 */
export async function getRecentActivity(): Promise<ActivityRow[]> {
  const [logs, purchases] = await Promise.all([
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: FEED_SIZE,
      select: {
        id: true,
        title: true,
        createdAt: true,
        user: {
          select: { id: true, displayName: true, name: true, username: true, email: true },
        },
      },
    }),
    db.purchase.findMany({
      where: { status: "completed", productId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: FEED_SIZE,
      select: {
        id: true,
        amount: true,
        currency: true,
        amountCharged: true,
        createdAt: true,
        product: { select: { title: true } },
        user: {
          select: { id: true, displayName: true, name: true, username: true, email: true },
        },
      },
    }),
  ]);

  // Resolve each involved member's current tier in one query.
  const userIds = Array.from(
    new Set([...logs.map((l) => l.user.id), ...purchases.map((p) => p.user.id)]),
  );
  const subs =
    userIds.length > 0
      ? await db.subscription.findMany({
          where: { userId: { in: userIds }, status: { in: ["active", "trialing"] } },
          orderBy: { createdAt: "desc" },
          select: { userId: true, tier: { select: { name: true } } },
        })
      : [];
  const tierByUser = new Map<string, string>();
  for (const s of subs) {
    if (!tierByUser.has(s.userId)) tierByUser.set(s.userId, s.tier.name);
  }

  const rows: ActivityRow[] = [];

  for (const log of logs) {
    rows.push({
      id: `log-${log.id}`,
      member: displayName(log.user),
      event: log.title,
      plan: tierByUser.get(log.user.id) ?? null,
      createdAt: log.createdAt,
    });
  }

  for (const p of purchases) {
    const title = p.product?.title ?? "a product";
    // Prefer the exact charged amount/currency; fall back to USD `amount`.
    const price =
      p.amountCharged > 0
        ? formatMinorUnits(p.amountCharged, p.currency)
        : formatMinorUnits(p.amount, "USD");
    rows.push({
      id: `buy-${p.id}`,
      member: displayName(p.user),
      event: `Purchased ${title} for ${price}`,
      plan: tierByUser.get(p.user.id) ?? null,
      createdAt: p.createdAt,
    });
  }

  return rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, FEED_SIZE);
}

