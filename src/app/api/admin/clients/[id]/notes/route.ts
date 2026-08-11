import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

const VALID_NOTE_TYPES = ["general", "call_notes", "escalation", "win"] as const;

// POST /api/admin/clients/[id]/notes — create a note
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: userId } = await params;

  try {
    const body = await req.json();
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const noteType = VALID_NOTE_TYPES.includes(body.noteType)
      ? body.noteType
      : "general";

    if (!content) {
      return NextResponse.json(
        { error: "Note content is required" },
        { status: 400 },
      );
    }

    if (content.length > 5000) {
      return NextResponse.json(
        { error: "Note content too long (max 5000 characters)" },
        { status: 400 },
      );
    }

    // Verify user exists
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const note = await db.adminNote.create({
      data: {
        userId,
        authorId: session.user?.id ?? "admin",
        content,
        noteType,
      },
    });

    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[admin/notes] create failed:", msg);
    return NextResponse.json(
      { error: "Failed to create note" },
      { status: 500 },
    );
  }
}

// DELETE /api/admin/clients/[id]/notes — delete a note by noteId query param
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: userId } = await params;

  try {
    const url = new URL(req.url);
    const noteId = url.searchParams.get("noteId");

    if (!noteId) {
      return NextResponse.json(
        { error: "noteId query parameter required" },
        { status: 400 },
      );
    }

    // Verify note exists and belongs to this client
    const note = await db.adminNote.findUnique({
      where: { id: noteId },
      select: { userId: true },
    });

    if (!note || note.userId !== userId) {
      return NextResponse.json(
        { error: "Note not found" },
        { status: 404 },
      );
    }

    await db.adminNote.delete({ where: { id: noteId } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[admin/notes] delete failed:", msg);
    return NextResponse.json(
      { error: "Failed to delete note" },
      { status: 500 },
    );
  }
}

