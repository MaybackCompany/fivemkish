import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/testimonials — all testimonials (admin only)
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const testimonials = await db.testimonial.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            displayName: true,
            selectedPath: true,
          },
        },
      },
    });

    return NextResponse.json({ testimonials });
  } catch (error) {
    console.error("Failed to fetch testimonials:", error);
    return NextResponse.json(
      { error: "Failed to fetch testimonials" },
      { status: 500 },
    );
  }
}

