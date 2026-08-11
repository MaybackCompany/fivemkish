import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// PATCH /api/admin/tickets/:id — admin updates status, teamNotes, assignedTo,
// or discordThread. Completing a ticket stamps completedAt.
//
// T1.9: the first engaging edit also stamps firstResponseAt/firstResponseBy.
// See isEngagement below for what counts and, more importantly, what this
// number is NOT allowed to be presented as.

const VALID_STATUSES = new Set(["pending", "in_progress", "completed", "cancelled"]);

/**
 * Does this edit mean a human picked the ticket up?
 *
 * Counts: moving the status off "pending", or linking the Discord thread where
 * the work happens. Deliberately excluded: teamNotes (internal, can be written
 * without contacting anyone) and assignedTo (routing, not engagement) — either
 * alone would let the SLA clock be stopped without the client hearing anything.
 *
 * This measures "team picked it up". The actual reply is sent in Discord, which
 * this system cannot see, so firstResponseAt must not be published as a
 * client-facing response-time guarantee. Doing that would recreate exactly the
 * kind of unbacked promise the T1.1/T1.16 batch removed.
 */
function isEngagement(
  body: { status?: string; discordThread?: string | null },
  existing: { status: string; discordThread: string | null },
): boolean {
  const movedOffPending =
    body.status !== undefined && body.status !== "pending" && existing.status === "pending";
  const linkedThread =
    body.discordThread !== undefined &&
    !!body.discordThread?.trim() &&
    !existing.discordThread?.trim();
  return movedOffPending || linkedThread;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = (await request.json()) as {
      status?: string;
      teamNotes?: string;
      assignedTo?: string | null;
      discordThread?: string | null;
    };

    const existing = await db.serviceTicket.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const data: {
      status?: string;
      teamNotes?: string;
      assignedTo?: string | null;
      discordThread?: string | null;
      completedAt?: Date | null;
      firstResponseAt?: Date;
      firstResponseBy?: string | null;
    } = {};

    if (body.status !== undefined) {
      if (!VALID_STATUSES.has(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      data.status = body.status;
      if (body.status === "completed" && !existing.completedAt) {
        data.completedAt = new Date();
      } else if (body.status !== "completed" && existing.completedAt) {
        data.completedAt = null;
      }
    }
    if (body.teamNotes !== undefined) data.teamNotes = body.teamNotes;
    if (body.assignedTo !== undefined) data.assignedTo = body.assignedTo;
    if (body.discordThread !== undefined) data.discordThread = body.discordThread;

    // First engagement only: never re-stamped, so a ticket reopened months
    // later keeps its real first-response time instead of resetting to now.
    if (!existing.firstResponseAt && isEngagement(body, existing)) {
      data.firstResponseAt = new Date();
      data.firstResponseBy = admin.user?.id ?? null;
    }

    const updated = await db.serviceTicket.update({ where: { id }, data });

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("PATCH /api/admin/tickets/:id error:", error);
    return NextResponse.json(
      { error: "Failed to update ticket" },
      { status: 500 },
    );
  }
}

