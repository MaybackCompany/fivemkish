import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

const VALID_REASONS = [
  "got_what_needed",
  "not_seeing_results",
  "too_expensive",
  "no_time",
  "not_expected",
  "need_more_help",
  "other",
] as const;

// POST /api/billing/cancel-feedback — save cancel reason + feedback
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { subscriptionId, reason, comment } = body as {
      subscriptionId: string;
      reason: string;
      comment?: string;
    };

    if (!subscriptionId || !reason) {
      return NextResponse.json(
        { error: "subscriptionId and reason are required" },
        { status: 400 },
      );
    }

    if (!VALID_REASONS.includes(reason as (typeof VALID_REASONS)[number])) {
      return NextResponse.json(
        { error: `Invalid reason. Must be one of: ${VALID_REASONS.join(", ")}` },
        { status: 400 },
      );
    }

    // Verify the subscription belongs to this user
    const subscription = await db.subscription.findFirst({
      where: {
        id: subscriptionId,
        userId: session.user.id,
      },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: "Subscription not found" },
        { status: 404 },
      );
    }

    const feedback = await db.cancelFeedback.create({
      data: {
        subscriptionId,
        reason,
        comment: (comment ?? "").slice(0, 1000),
        offeredDiscount: false,
        acceptedOffer: false,
      },
    });

    return NextResponse.json({ id: feedback.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/billing/cancel-feedback error:", error);
    return NextResponse.json(
      { error: "Failed to save cancel feedback" },
      { status: 500 },
    );
  }
}

