import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { recordClassroomAudit } from "@/lib/classroom-forge/audit";

const schema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(1000),
});

// POST /api/classroom/admin/lessons/reorder — set lesson.position from the
// order of orderedIds (index = new position).
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireClassroomAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rl = checkRateLimit(`classroom-admin:lessons:reorder:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { orderedIds } = parsed.data;

  await db.$transaction(
    orderedIds.map((id, index) =>
      db.lesson.update({ where: { id }, data: { position: index } }),
    ),
  );

  await recordClassroomAudit(session.user.id, "lesson.reorder", "lesson", "batch", {
    count: orderedIds.length,
  });
  return NextResponse.json({ success: true });
}

