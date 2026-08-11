import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// POST /api/admin/support-answers — log one Dev Help answer into the corpus.
// GET  /api/admin/support-answers — list recent entries (review queue).
//
// T1.12. Every answer the team gives in Dev Help is currently written once in
// Discord and lost, so the next person asking the same thing gets it typed out
// again. This endpoint is the capture point that turns that recurring cost into
// an asset, and it is the corpus Fase 4's assistant is gated on (plan T4.1).
//
// Deliberately a low-friction write: one POST with a question and an answer.
// A capture step that costs the answerer more than a few seconds does not get
// used, and an unused pipeline produces an empty corpus.

const VALID_SOURCES = new Set(["dev_help", "ticket", "call", "faq"]);
const MAX_LEN = 8000;

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      question?: unknown;
      answer?: unknown;
      source?: unknown;
      tags?: unknown;
      sourceUrl?: unknown;
      approved?: unknown;
    };

    const question = typeof body.question === "string" ? body.question.trim() : "";
    const answer = typeof body.answer === "string" ? body.answer.trim() : "";
    if (!question || !answer) {
      return NextResponse.json(
        { error: "Both `question` and `answer` are required." },
        { status: 400 },
      );
    }

    const source = typeof body.source === "string" ? body.source : "dev_help";
    if (!VALID_SOURCES.has(source)) {
      return NextResponse.json({ error: "Invalid source." }, { status: 400 });
    }

    const tags =
      typeof body.tags === "string"
        ? body.tags
            .split(",")
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean)
            .join(",")
            .slice(0, 191)
        : "";

    const entry = await db.supportAnswer.create({
      data: {
        question: question.slice(0, MAX_LEN),
        answer: answer.slice(0, MAX_LEN),
        source,
        tags,
        authorId: admin.user?.id ?? null,
        sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl.slice(0, 500) : null,
        // Approval is explicit. A wrong answer in the corpus trains a wrong
        // assistant, so nothing reaches the export by default.
        approvedAt: body.approved === true ? new Date() : null,
      },
      select: { id: true, approvedAt: true },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/support-answers error:", error);
    return NextResponse.json({ error: "Failed to log answer" }, { status: 500 });
  }
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const entries = await db.supportAnswer.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      question: true,
      source: true,
      tags: true,
      approvedAt: true,
      createdAt: true,
    },
  });

  const pending = entries.filter((e) => !e.approvedAt).length;
  return NextResponse.json({ entries, pending });
}

