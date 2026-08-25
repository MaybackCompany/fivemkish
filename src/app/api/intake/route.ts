import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { normalizePath } from "@/lib/user-path";
import { checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";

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
const MAX_BODY_BYTES = 32 * 1024;
const MAX_RESPONSES = 32;
const MAX_QUESTION_ID_LENGTH = 64;
const MAX_ANSWER_LENGTH = 512;
const MAX_LEAD_ID_LENGTH = 191;

interface IntakeResponseInput {
  questionId: string;
  answer: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateResponses(value: unknown): IntakeResponseInput[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_RESPONSES) {
    return null;
  }
  const seen = new Set<string>();
  const responses: IntakeResponseInput[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const questionId =
      typeof item.questionId === "string" ? item.questionId.trim() : "";
    const answer = typeof item.answer === "string" ? item.answer.trim() : "";
    if (
      !questionId ||
      questionId.length > MAX_QUESTION_ID_LENGTH ||
      !answer ||
      answer.length > MAX_ANSWER_LENGTH ||
      seen.has(questionId)
    ) {
      return null;
    }
    seen.add(questionId);
    responses.push({ questionId, answer });
  }
  return responses;
}

// POST /api/intake — save intake responses
export async function POST(req: NextRequest) {
  try {
    const sharedRate = await checkAuthRateLimit(
      "public_intake",
      enterpriseRateLimitKey(req),
    );
    if (!sharedRate.allowed) {
      return NextResponse.json(
        { error: sharedRate.unavailable ? "Submission protection is temporarily unavailable." : "Too many requests. Please try again later." },
        { status: sharedRate.unavailable ? 503 : 429, headers: { "Retry-After": String(sharedRate.retryAfter ?? 60) } },
      );
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Request body is too large" }, { status: 413 });
    }
    let body: unknown;
    try {
      body = JSON.parse(rawBody) as unknown;
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (!isRecord(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const {
      responses,
      derivedPath,
      derivedTier,
      derivedFramework,
      derivedExperience,
      leadId,
    } = body;

    const validatedResponses = validateResponses(responses);
    if (!validatedResponses) {
      return NextResponse.json(
        { error: "Responses must contain 1 to 32 bounded question answers" },
        { status: 400 },
      );
    }

    // Validate derived fields
    if (
      derivedPath != null &&
      (typeof derivedPath !== "string" ||
        !ACCEPTED_PATH_INPUTS.includes(
          derivedPath as (typeof ACCEPTED_PATH_INPUTS)[number],
        ))
    ) {
      return NextResponse.json(
        { error: "Invalid derivedPath" },
        { status: 400 },
      );
    }

    // Normalize: legacy "entrepreneur" → "developer". Never persist legacy.
    const normalizedDerivedPath = ACCEPTED_PATH_INPUTS.includes(
      derivedPath as (typeof ACCEPTED_PATH_INPUTS)[number],
    )
      ? normalizePath(derivedPath as (typeof ACCEPTED_PATH_INPUTS)[number])
      : null;

    if (
      derivedTier != null &&
      (typeof derivedTier !== "string" ||
        !VALID_TIERS.includes(derivedTier as (typeof VALID_TIERS)[number]))
    ) {
      return NextResponse.json({ error: "Invalid derivedTier" }, { status: 400 });
    }
    if (
      derivedFramework != null &&
      (typeof derivedFramework !== "string" ||
        !VALID_FRAMEWORKS.includes(
          derivedFramework as (typeof VALID_FRAMEWORKS)[number],
        ))
    ) {
      return NextResponse.json({ error: "Invalid derivedFramework" }, { status: 400 });
    }
    if (
      derivedExperience != null &&
      (typeof derivedExperience !== "string" ||
        !VALID_EXPERIENCE.includes(
          derivedExperience as (typeof VALID_EXPERIENCE)[number],
        ))
    ) {
      return NextResponse.json({ error: "Invalid derivedExperience" }, { status: 400 });
    }
    if (
      leadId != null &&
      (typeof leadId !== "string" || leadId.trim().length > MAX_LEAD_ID_LENGTH)
    ) {
      return NextResponse.json({ error: "Invalid leadId" }, { status: 400 });
    }

    // Get user if logged in (optional — quiz can be taken anonymously)
    const session = await getSession();
    const userId = session?.user?.id ?? null;

    const intake = await db.intakeResponse.create({
      data: {
        userId,
        // Client input may not attach an intake to an arbitrary lead record.
        // Lead association is server-owned and currently not needed by the quiz.
        leadId: null,
        responses: JSON.stringify(validatedResponses),
        derivedPath: normalizedDerivedPath,
        derivedTier: VALID_TIERS.includes(derivedTier as (typeof VALID_TIERS)[number])
          ? (derivedTier as (typeof VALID_TIERS)[number])
          : null,
        derivedFramework: VALID_FRAMEWORKS.includes(
          derivedFramework as (typeof VALID_FRAMEWORKS)[number],
        )
          ? (derivedFramework as (typeof VALID_FRAMEWORKS)[number])
          : null,
        derivedExperience: VALID_EXPERIENCE.includes(
          derivedExperience as (typeof VALID_EXPERIENCE)[number],
        )
          ? (derivedExperience as (typeof VALID_EXPERIENCE)[number])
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
