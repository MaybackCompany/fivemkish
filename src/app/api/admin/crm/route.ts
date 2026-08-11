import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/permissions";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

// Admin: team-seat grants — list members with a team footprint and grant bonus
// seats on top of their plan seats (lib/team.ts reads bonusSeats).

const MAX_BONUS_SEATS = 20;

interface SeatRow {
  userId: string;
  name: string;
  email: string | null;
  permissionLevel: number;
  tierName: string | null;
  bonusSeats: number;
  planSeats: number;
  seatsUsed: number;
}

async function buildRows(where: object): Promise<SeatRow[]> {
  const users = await db.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      id: true,
      displayName: true,
      name: true,
      email: true,
      permissionLevel: true,
      bonusSeats: true,
      subscriptions: {
        where: { status: { in: ["active", "trialing"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { seats: true, tier: { select: { name: true } } },
      },
      _count: { select: { teamOwnerships: { where: { status: "active" } } } },
    },
  });

  return users.map((u) => {
    const sub = u.subscriptions[0] ?? null;
    const planSeats = Math.max(1, sub?.seats ?? 1);
    return {
      userId: u.id,
      name: u.displayName || u.name || u.email || "Unknown",
      email: u.email,
      permissionLevel: u.permissionLevel,
      tierName: sub?.tier.name ?? null,
      bonusSeats: u.bonusSeats,
      planSeats,
      seatsUsed: u._count.teamOwnerships,
    };
  });
}

// GET /api/admin/crm?q=search — team owners by default; user search with ?q.
export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  if (q) {
    const where = {
      OR: [
        { email: { contains: q } },
        { displayName: { contains: q } },
        { name: { contains: q } },
      ],
    };
    return NextResponse.json({ rows: await buildRows(where) });
  }

  // Default view: anyone with a team footprint or a seat grant.
  const where = {
    OR: [
      { teamOwnerships: { some: { status: "active" } } },
      { bonusSeats: { gt: 0 } },
      { permissionLevel: { gte: 3 } },
    ],
  };
  return NextResponse.json({ rows: await buildRows(where) });
}

// PATCH /api/admin/crm — { userId, bonusSeats }
export async function PATCH(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const userId = String(body?.userId ?? "");
  if (!userId) return NextResponse.json({ error: "Missing userId." }, { status: 400 });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, bonusSeats: true, email: true, displayName: true },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (body?.bonusSeats === undefined) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }
  const n = Number(body.bonusSeats);
  if (!Number.isFinite(n) || n < 0 || n > MAX_BONUS_SEATS) {
    return NextResponse.json({ error: `bonusSeats must be 0-${MAX_BONUS_SEATS}.` }, { status: 400 });
  }
  const bonusSeats = Math.floor(n);

  await db.user.update({ where: { id: userId }, data: { bonusSeats } });

  if (bonusSeats !== user.bonusSeats) {
    await logActivity({
      userId,
      actorUserId: session.user.id,
      type: "plan_change",
      title: `Bonus seats set to ${bonusSeats} by admin`,
      meta: { bonusSeats },
    });
  }

  const rows = await buildRows({ id: userId });
  return NextResponse.json({ ok: true, row: rows[0] ?? null });
}

