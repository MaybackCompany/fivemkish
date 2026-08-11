import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { recomputeTeammateAccess, seatSummary } from "@/lib/team";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

// POST /api/team/accept — the signed-in invitee redeems a seat token. Creates
// the membership and mirrors the owner's access onto them.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to accept." }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token;
  if (!token) return NextResponse.json({ error: "Missing token." }, { status: 400 });

  const invite = await db.seatInvitation.findUnique({ where: { token } });
  if (!invite || invite.status !== "pending") {
    return NextResponse.json({ error: "This invite is no longer valid." }, { status: 410 });
  }
  if (invite.expiresAt < new Date()) {
    await db.seatInvitation.update({ where: { id: invite.id }, data: { status: "expired" } });
    return NextResponse.json({ error: "This invite has expired." }, { status: 410 });
  }
  if (invite.ownerUserId === session.user.id) {
    return NextResponse.json({ error: "You cannot accept your own invite." }, { status: 400 });
  }

  // Re-check the owner still has a free seat (they may have downgraded).
  const summary = await seatSummary(invite.ownerUserId);
  const alreadyMine = await db.teamMembership.findFirst({
    where: { ownerUserId: invite.ownerUserId, memberUserId: session.user.id, status: "active" },
    select: { id: true },
  });
  if (!alreadyMine && summary.used >= Math.max(0, summary.purchased - 1)) {
    return NextResponse.json({ error: "The owner has no free seats right now." }, { status: 409 });
  }

  await db.teamMembership.upsert({
    where: { ownerUserId_memberUserId: { ownerUserId: invite.ownerUserId, memberUserId: session.user.id } },
    update: { status: "active", seatRole: invite.seatRole, accessLevel: invite.accessLevel, removedAt: null },
    create: {
      ownerUserId: invite.ownerUserId,
      memberUserId: session.user.id,
      seatRole: invite.seatRole,
      accessLevel: invite.accessLevel,
      status: "active",
    },
  });
  await db.seatInvitation.update({
    where: { id: invite.id },
    data: { status: "accepted", acceptedAt: new Date() },
  });

  await recomputeTeammateAccess(session.user.id);
  await logActivity({ userId: session.user.id, actorUserId: invite.ownerUserId, type: "seat_accept", title: `Joined a team as ${invite.seatRole}`, meta: { seatRole: invite.seatRole } });
  return NextResponse.json({ ok: true });
}

