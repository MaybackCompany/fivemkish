import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// POST /api/user/onboarding-complete — mark the current user's onboarding as
// finished. Idempotent: re-posting just refreshes the timestamp. Auth required.
// Upsert mirrors /api/user/path so the dev-admin user (who may not exist in DB)
// is handled the same way.
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const updated = await db.user.upsert({
      where: { id: session.user.id },
      update: { onboardingCompletedAt: now },
      create: {
        id: session.user.id,
        discordId: session.user.id,
        username: session.user.name ?? "user",
        displayName: session.user.name ?? "User",
        onboardingCompletedAt: now,
      },
      select: { onboardingCompletedAt: true },
    });

    return NextResponse.json({
      onboardingCompletedAt: updated.onboardingCompletedAt,
    });
  } catch (error) {
    console.error("Failed to mark onboarding complete:", error);
    return NextResponse.json(
      { error: "Failed to mark onboarding complete" },
      { status: 500 },
    );
  }
}

