import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// PATCH /api/admin/roadmaps/:id — mark an Elite kickoff roadmap as delivered.
//
// T1.9. Elite sells "your personalized roadmap within 48 hours of onboarding".
// PersonalizedRoadmap.generatedAt could never evidence that: it records when
// the quiz auto-built a draft, which happens in milliseconds and is not the
// thing that was sold. The promised artefact is produced by a human on the
// kickoff call, and that act left no trace anywhere, so compliance with the
// 48h promise was not merely unqueried — it was unmeasurable.
//
// There is no generator to infer delivery from, so the manual act is
// instrumented directly: an admin marks it, and we record who and when.
// `delivered: false` un-marks, because a mis-click must be correctable, and a
// number nobody can correct is a number people stop trusting.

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
    const body = (await request.json()) as { delivered?: unknown };

    if (typeof body.delivered !== "boolean") {
      return NextResponse.json(
        { error: "`delivered` must be a boolean" },
        { status: 400 },
      );
    }

    const existing = await db.personalizedRoadmap.findUnique({
      where: { id },
      select: { id: true, deliveredAt: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // Re-marking an already-delivered roadmap keeps the original timestamp:
    // the first delivery is the one the SLA was measured against.
    if (body.delivered && existing.deliveredAt) {
      return NextResponse.json({ roadmap: existing, unchanged: true });
    }

    const roadmap = await db.personalizedRoadmap.update({
      where: { id },
      data: body.delivered
        ? { deliveredAt: new Date(), deliveredBy: admin.user?.id ?? null }
        : { deliveredAt: null, deliveredBy: null },
      select: { id: true, deliveredAt: true, deliveredBy: true, slaStartedAt: true },
    });

    return NextResponse.json({ roadmap });
  } catch (error) {
    console.error("PATCH /api/admin/roadmaps/:id error:", error);
    return NextResponse.json(
      { error: "Failed to update roadmap" },
      { status: 500 },
    );
  }
}

