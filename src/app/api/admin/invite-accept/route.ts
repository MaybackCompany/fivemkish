import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { recordAuthEvent } from "@/lib/auth-events";

// Accept an admin-team invite. This route is reachable by ANY signed-in user
// (the invitee is not yet an admin), so it must NOT use requireAdmin. The only
// thing standing between a token holder and self-granted admin is the strict
// email match below: the signed-in session email must equal the invite email.
// Do not relax it.

interface AcceptBody {
  token?: unknown;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body: AcceptBody = await request.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ error: "Invite invalid or expired." }, { status: 400 });
  }

  const invite = await db.adminInvite.findUnique({ where: { token } });
  if (!invite || invite.acceptedAt || invite.expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Invite invalid or expired." }, { status: 400 });
  }

  // SECURITY-CRITICAL: the signed-in user must own the invited email. Without
  // this, anyone holding the token could promote their own account to admin.
  const sessionEmail = session.user.email?.toLowerCase();
  if (!sessionEmail || sessionEmail !== invite.email.toLowerCase()) {
    return NextResponse.json(
      { error: "This invite was sent to a different email." },
      { status: 403 },
    );
  }

  await db.user.update({
    where: { id: session.user.id },
    data: { role: invite.role },
  });
  await db.adminInvite.update({
    where: { id: invite.id },
    data: { acceptedAt: new Date() },
  });

  await recordAuthEvent({
    userId: session.user.id,
    actorUserId: invite.invitedById,
    type: "admin_granted",
  }).catch(() => {});

  return NextResponse.json({ ok: true });
}

