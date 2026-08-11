import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// POST /api/user/testimonial — submit a testimonial
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { biggestWin, previousStruggle, wouldRecommend, canFeature } = body;

    if (!biggestWin || typeof biggestWin !== "string") {
      return NextResponse.json(
        { error: "biggestWin is required and must be a string" },
        { status: 400 },
      );
    }

    if (typeof wouldRecommend !== "boolean") {
      return NextResponse.json(
        { error: "wouldRecommend must be a boolean" },
        { status: 400 },
      );
    }

    // Get user's selected path
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true },
    });

    const pathType = user?.selectedPath ?? "developer";

    // Check for existing testimonial to prevent duplicates
    const existing = await db.testimonial.findFirst({
      where: { userId: session.user.id },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted a testimonial" },
        { status: 409 },
      );
    }

    const testimonial = await db.testimonial.create({
      data: {
        userId: session.user.id,
        pathType,
        biggestWin,
        previousStruggle: previousStruggle ?? null,
        wouldRecommend,
        canFeature: canFeature === true,
      },
    });

    return NextResponse.json({ testimonial });
  } catch (error) {
    console.error("Failed to submit testimonial:", error);
    return NextResponse.json(
      { error: "Failed to submit testimonial" },
      { status: 500 },
    );
  }
}

