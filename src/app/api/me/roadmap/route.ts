import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/me/roadmap — fetch the authenticated user's most recent roadmap
export async function GET() {
  const session = await getSession();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  }

  const roadmap = await db.personalizedRoadmap.findFirst({
    where: { userId },
    orderBy: { generatedAt: "desc" },
    include: { intake: { select: { derivedPath: true } } },
  });

  if (!roadmap) {
    return NextResponse.json({ roadmap: null });
  }

  let steps: unknown[] = [];
  let warnings: string[] = [];
  try {
    steps = JSON.parse(roadmap.stepsJson);
  } catch {
    steps = [];
  }
  try {
    warnings = JSON.parse(roadmap.warningsJson);
  } catch {
    warnings = [];
  }

  return NextResponse.json({
    roadmap: {
      id: roadmap.id,
      title: roadmap.title,
      summary: roadmap.summary,
      path: roadmap.intake?.derivedPath ?? null,
      steps,
      warnings,
    },
    generatedAt: roadmap.generatedAt.toISOString(),
  });
}

