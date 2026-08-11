import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// Hard DB ceiling: `ninetyDayGoal` is a Prisma String? = VARCHAR(191) on
// MariaDB. Anything longer throws P2000 (verified in prod logs: every goal
// save over 191 chars 500'd, which broke onboarding for new members). Keep
// this at 191 unless the column is widened first (ALTER TABLE `User` MODIFY
// `ninetyDayGoal` TEXT NULL, then also raise the client's counter).
const MAX_GOAL_LEN = 191;

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { ninetyDayGoal: true },
  });
  return NextResponse.json({ ninetyDayGoal: user?.ninetyDayGoal ?? null });
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const raw = (body as { goal?: unknown })?.goal;
  if (raw !== null && typeof raw !== "string") {
    return NextResponse.json({ error: "goal must be a string or null" }, { status: 400 });
  }
  const goal =
    raw === null
      ? null
      : raw.trim().slice(0, MAX_GOAL_LEN) || null;

  await db.user.update({
    where: { id: session.user.id },
    data: { ninetyDayGoal: goal },
  });
  return NextResponse.json({ ninetyDayGoal: goal });
}

