import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/testimonials — public, approved + canFeature testimonials only
export async function GET() {
  try {
    const testimonials = await db.testimonial.findMany({
      where: {
        approved: true,
        canFeature: true,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        user: {
          select: {
            displayName: true,
          },
        },
      },
    });

    const result = testimonials.map((t) => ({
      id: t.id,
      biggestWin: t.biggestWin,
      previousStruggle: t.previousStruggle,
      wouldRecommend: t.wouldRecommend,
      pathType: t.pathType,
      displayName: t.user.displayName,
      createdAt: t.createdAt,
    }));

    return NextResponse.json({ testimonials: result });
  } catch (error) {
    console.error("Failed to fetch testimonials:", error);
    return NextResponse.json(
      { error: "Failed to fetch testimonials" },
      { status: 500 },
    );
  }
}

