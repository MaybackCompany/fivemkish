import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { recomputeTeammateAccess } from "@/lib/team";
import { logActivity } from "@/lib/activity-log";
import { normalizeEmail } from "@/lib/auth-crypto";
import {
  lockTeamOwner,
  transactionalSeatSummary,
} from "@/lib/team-invitations";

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
  const now = new Date();
  const result = await db.$transaction(async (tx) => {
    if (!(await lockTeamOwner(tx, invite.ownerUserId))) {
      return { kind: "invalid" } as const;
    }

    // Re-read after taking the owner lock. A competing acceptance may have
    // consumed the token while this request was waiting.
    const currentInvite = await tx.seatInvitation.findUnique({
      where: { token },
    });
    if (!currentInvite || currentInvite.status !== "pending") {
      return { kind: "invalid" } as const;
    }
    if (currentInvite.expiresAt < now) {
      await tx.seatInvitation.updateMany({
        where: { id: currentInvite.id, status: "pending" },
        data: { status: "expired" },
      });
      return { kind: "expired" } as const;
    }
    if (currentInvite.ownerUserId === session.user.id) {
      return { kind: "self" } as const;
    }
    if (
      !session.user.email ||
      normalizeEmail(currentInvite.email) !== normalizeEmail(session.user.email)
    ) {
      return { kind: "wrong_email" } as const;
    }

    const alreadyMine = await tx.teamMembership.findFirst({
      where: {
        ownerUserId: currentInvite.ownerUserId,
        memberUserId: session.user.id,
        status: "active",
      },
      select: { id: true },
    });
    const summary = await transactionalSeatSummary(
      tx,
      currentInvite.ownerUserId,
    );
    if (!alreadyMine && summary.used >= Math.max(0, summary.purchased - 1)) {
      return { kind: "no_seats" } as const;
    }

    // Claim the still-pending token before creating the membership. The
    // conditional write is the durable replay guard; rollback restores it if
    // the membership write fails.
    const claim = await tx.seatInvitation.updateMany({
      where: {
        id: currentInvite.id,
        status: "pending",
        expiresAt: { gte: now },
      },
      data: { status: "accepted", acceptedAt: now },
    });
    if (claim.count !== 1) return { kind: "invalid" } as const;

    await tx.teamMembership.upsert({
      where: {
        ownerUserId_memberUserId: {
          ownerUserId: currentInvite.ownerUserId,
          memberUserId: session.user.id,
        },
      },
      update: {
        status: "active",
        seatRole: currentInvite.seatRole,
        accessLevel: currentInvite.accessLevel,
        removedAt: null,
      },
      create: {
        ownerUserId: currentInvite.ownerUserId,
        memberUserId: session.user.id,
        seatRole: currentInvite.seatRole,
        accessLevel: currentInvite.accessLevel,
        status: "active",
      },
    });

    return { kind: "accepted", invite: currentInvite } as const;
  });

  if (result.kind === "invalid") {
    return NextResponse.json({ error: "This invite is no longer valid." }, { status: 410 });
  }
  if (result.kind === "expired") {
    return NextResponse.json({ error: "This invite has expired." }, { status: 410 });
  }
  if (result.kind === "self") {
    return NextResponse.json({ error: "You cannot accept your own invite." }, { status: 400 });
  }
  if (result.kind === "wrong_email") {
    return NextResponse.json(
      { error: "This invite was sent to a different email address." },
      { status: 403 },
    );
  }
  if (result.kind === "no_seats") {
    return NextResponse.json({ error: "The owner has no free seats right now." }, { status: 409 });
  }

  await recomputeTeammateAccess(session.user.id);
  await logActivity({ userId: session.user.id, actorUserId: result.invite.ownerUserId, type: "seat_accept", title: `Joined a team as ${result.invite.seatRole}`, meta: { seatRole: result.invite.seatRole } });
  return NextResponse.json({ ok: true });
}
