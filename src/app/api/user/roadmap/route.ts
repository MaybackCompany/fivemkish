import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/user/roadmap — fetch the logged-in user's personalized roadmap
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
    return NextResponse.json(null, { status: 200 });
  }

  let steps = [];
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
    id: roadmap.id,
    title: roadmap.title,
    summary: roadmap.summary,
    path: roadmap.intake?.derivedPath ?? null,
    steps,
    warnings,
    generatedAt: roadmap.generatedAt,
    lastRegenAt: roadmap.lastRegenAt,
  });
}

