import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { recomputeTeammateAccess } from "@/lib/team";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

// DELETE /api/team/member/[id] — owner revokes a teammate's seat. The teammate
// drops back to their own base access (and Discord roles re-sync).
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const membership = await db.teamMembership.findFirst({
    where: { id, ownerUserId: session.user.id, status: "active" },
    select: { id: true, memberUserId: true },
  });
  if (!membership) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.teamMembership.update({
    where: { id: membership.id },
    data: { status: "removed", removedAt: new Date() },
  });
  // Recompute the (now ex-)teammate's access from their own base.
  await recomputeTeammateAccess(membership.memberUserId);
  await logActivity({ userId: membership.memberUserId, actorUserId: session.user.id, type: "seat_revoke", title: "Team seat removed" });
  return NextResponse.json({ ok: true });
}

