import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

const VALID_TRIGGER_POINTS = [
  "activation_complete",
  "milestone_3",
  "day_14_checkin",
  "product_complete",
  "cancel",
] as const;

// POST /api/user/feedback — submit feedback for a trigger point
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { triggerPoint, response, responseText } = body;

    if (
      !triggerPoint ||
      !VALID_TRIGGER_POINTS.includes(triggerPoint as (typeof VALID_TRIGGER_POINTS)[number])
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid triggerPoint. Must be one of: activation_complete, milestone_3, day_14_checkin, product_complete, cancel",
        },
        { status: 400 },
      );
    }

    if (!response || typeof response !== "string") {
      return NextResponse.json(
        { error: "response is required and must be a string" },
        { status: 400 },
      );
    }

    const feedback = await db.userFeedback.upsert({
      where: {
        userId_triggerPoint: {
          userId: session.user.id,
          triggerPoint,
        },
      },
      update: {
        response,
        responseText: responseText ?? null,
        dismissed: false,
      },
      create: {
        userId: session.user.id,
        triggerPoint,
        response,
        responseText: responseText ?? null,
      },
    });

    return NextResponse.json({ feedback });
  } catch (error) {
    console.error("Failed to submit feedback:", error);
    return NextResponse.json(
      { error: "Failed to submit feedback" },
      { status: 500 },
    );
  }
}

// PATCH /api/user/feedback — dismiss a feedback trigger point
export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { triggerPoint } = body;

    if (!triggerPoint || typeof triggerPoint !== "string") {
      return NextResponse.json(
        { error: "triggerPoint is required" },
        { status: 400 },
      );
    }

    await db.userFeedback.upsert({
      where: {
        userId_triggerPoint: {
          userId: session.user.id,
          triggerPoint,
        },
      },
      update: { dismissed: true },
      create: {
        userId: session.user.id,
        triggerPoint,
        response: "dismissed",
        dismissed: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to dismiss feedback:", error);
    return NextResponse.json(
      { error: "Failed to dismiss feedback" },
      { status: 500 },
    );
  }
}

