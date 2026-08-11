import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { normalizePath } from "@/lib/user-path";

// Accepts legacy "entrepreneur" — coerced to "developer" before persistence.
const ACCEPTED_PATH_INPUTS = ["server_owner", "developer", "entrepreneur"] as const;
// "free" is the quiz's free branch (QuizClient deriveResult), not a subscription
// tier: no SubscriptionTier row has that slug. It is here so the value survives
// persist — VALID_TIERS.includes() below nulls anything it does not list, which
// would silently drop the one branch we added in order to measure it.
// Note "pro" IS Builder: the tier's display name and its slug have never matched.
const VALID_TIERS = ["free", "pro", "elite", "enterprise"] as const;
const VALID_FRAMEWORKS = ["esx", "qbcore", "qbox", "undecided"] as const;
const VALID_EXPERIENCE = ["beginner", "intermediate", "advanced"] as const;

// POST /api/intake — save intake responses
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      responses,
      derivedPath,
      derivedTier,
      derivedFramework,
      derivedExperience,
      leadId,
    } = body;

    // Validate responses is a non-empty array
    if (!Array.isArray(responses) || responses.length === 0) {
      return NextResponse.json(
        { error: "Responses array is required" },
        { status: 400 },
      );
    }

    // Validate derived fields
    if (derivedPath && !ACCEPTED_PATH_INPUTS.includes(derivedPath)) {
      return NextResponse.json(
        { error: "Invalid derivedPath" },
        { status: 400 },
      );
    }

    // Normalize: legacy "entrepreneur" → "developer". Never persist legacy.
    const normalizedDerivedPath = ACCEPTED_PATH_INPUTS.includes(derivedPath)
      ? normalizePath(derivedPath)
      : null;

    // Get user if logged in (optional — quiz can be taken anonymously)
    const session = await getSession();
    const userId = session?.user?.id ?? null;

    const intake = await db.intakeResponse.create({
      data: {
        userId,
        leadId: typeof leadId === "string" ? leadId : null,
        responses: JSON.stringify(responses),
        derivedPath: normalizedDerivedPath,
        derivedTier: VALID_TIERS.includes(derivedTier) ? derivedTier : null,
        derivedFramework: VALID_FRAMEWORKS.includes(derivedFramework)
          ? derivedFramework
          : null,
        derivedExperience: VALID_EXPERIENCE.includes(derivedExperience)
          ? derivedExperience
          : null,
        completedAt: new Date(),
      },
    });

    // If logged in, update the user's selected path
    if (userId && normalizedDerivedPath) {
      await db.user.update({
        where: { id: userId },
        data: { selectedPath: normalizedDerivedPath },
      });
    }

    return NextResponse.json({ id: intake.id }, { status: 201 });
  } catch (error) {
    // Log safely without exposing error details
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[intake] save failed:", msg);
    return NextResponse.json(
      { error: "Failed to save intake responses" },
      { status: 500 },
    );
  }
}

