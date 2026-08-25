import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateIntakeRoadmap } from "@/lib/intake-roadmap";
import { getSession } from "@/lib/permissions";

const MAX_REQUEST_BODY_BYTES = 1024;
const MAX_INTAKE_ID_LENGTH = 191;
const MAX_STORED_RESPONSES_BYTES = 32 * 1024;
const MAX_RESPONSES = 32;
const MAX_QUESTION_ID_LENGTH = 64;
const MAX_ANSWER_LENGTH = 512;

interface StoredIntakeResponse {
  questionId: string;
  answer: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStoredResponses(raw: string): StoredIntakeResponse[] | null {
  if (new TextEncoder().encode(raw).byteLength > MAX_STORED_RESPONSES_BYTES) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_RESPONSES) {
    return null;
  }

  const responses: StoredIntakeResponse[] = [];
  const seen = new Set<string>();
  for (const item of parsed) {
    if (!isRecord(item)) return null;
    const questionId = typeof item.questionId === "string" ? item.questionId.trim() : "";
    const answer = typeof item.answer === "string" ? item.answer.trim() : "";
    if (
      !questionId ||
      questionId.length > MAX_QUESTION_ID_LENGTH ||
      !answer ||
      answer.length > MAX_ANSWER_LENGTH ||
      seen.has(questionId)
    ) {
      return null;
    }
    seen.add(questionId);
    responses.push({ questionId, answer });
  }
  return responses;
}

// POST /api/intake/roadmap — persist the current answer-based checklist.
export async function POST(req: NextRequest) {
  const session = await getSession();
  const userId = session?.user?.id ?? null;

  let body: unknown;
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BODY_BYTES) {
      return NextResponse.json({ error: "Request body is too large" }, { status: 413 });
    }
    body = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const intakeId =
    isRecord(body) && typeof body.intakeId === "string" ? body.intakeId.trim() : "";
  if (!intakeId || intakeId.length > MAX_INTAKE_ID_LENGTH) {
    return NextResponse.json({ error: "intakeId is required" }, { status: 400 });
  }

  try {
    const intake = await db.intakeResponse.findUnique({ where: { id: intakeId } });
    if (!intake) {
      return NextResponse.json({ error: "Intake not found" }, { status: 404 });
    }
    if (intake.userId && intake.userId !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const responses = parseStoredResponses(intake.responses);
    if (!responses) {
      return NextResponse.json({ error: "Invalid intake data" }, { status: 400 });
    }

    const answers = Object.create(null) as Record<string, string>;
    for (const response of responses) answers[response.questionId] = response.answer;
    const rawPath = intake.derivedPath ?? answers.goal ?? "server_owner";
    const path = rawPath === "developer" || rawPath === "entrepreneur" ? "developer" : "server_owner";
    const roadmapData = generateIntakeRoadmap(path, answers);
    const now = new Date();
    const roadmap = await db.personalizedRoadmap.upsert({
      where: { intakeId },
      create: {
        userId,
        intakeId,
        title: roadmapData.title,
        summary: roadmapData.summary,
        stepsJson: JSON.stringify(roadmapData.steps),
        warningsJson: JSON.stringify(roadmapData.warnings),
        slaStartedAt: userId ? now : null,
      },
      update: {
        title: roadmapData.title,
        summary: roadmapData.summary,
        stepsJson: JSON.stringify(roadmapData.steps),
        warningsJson: JSON.stringify(roadmapData.warnings),
        lastRegenAt: now,
      },
    });

    return NextResponse.json(
      {
        id: roadmap.id,
        title: roadmapData.title,
        summary: roadmapData.summary,
        steps: roadmapData.steps,
        warnings: roadmapData.warnings,
        generatedAt: roadmap.generatedAt,
        lastRegenAt: roadmap.lastRegenAt,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("[roadmap] generation failed:", message);
    return NextResponse.json({ error: "Failed to generate roadmap" }, { status: 500 });
  }
}
