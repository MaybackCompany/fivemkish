import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/blog-public";
import { inviteEmailHtml, lockTeamOwner } from "@/lib/team-invitations";

export const dynamic = "force-dynamic";

// DELETE /api/team/invite/[id] — owner cancels a pending invite.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const revoked = await db.$transaction(async (tx) => {
    if (!(await lockTeamOwner(tx, session.user.id))) return false;
    const result = await tx.seatInvitation.updateMany({
      where: { id, ownerUserId: session.user.id, status: "pending" },
      data: { status: "revoked" },
    });
    return result.count === 1;
  });
  if (!revoked) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

// POST /api/team/invite/[id] — owner resends a pending invite email.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const invite = await db.seatInvitation.findFirst({
    where: { id, ownerUserId: session.user.id, status: "pending" },
    select: { id: true, email: true, token: true, seatRole: true },
  });
  if (!invite) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const owner = await db.user.findUnique({ where: { id: session.user.id }, select: { displayName: true, email: true } });
  const ownerName = owner?.displayName || owner?.email || "A FiveM Coach member";
  const acceptUrl = `${siteUrl()}/team/accept?token=${invite.token}`;
  await sendEmail(
    invite.email,
    `Reminder: ${ownerName} invited you to their FiveM Coach team`,
    inviteEmailHtml({
      ownerName,
      seatRole: invite.seatRole,
      acceptUrl,
      reminder: true,
    }),
  ).catch(() => {});
  return NextResponse.json({ ok: true });
}
