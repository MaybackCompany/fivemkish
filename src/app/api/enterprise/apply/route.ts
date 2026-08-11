import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { notifyOwner } from "@/lib/owner-alert";
import { checkRateLimit } from "@/lib/rate-limit";

// POST /api/enterprise/apply — submit enterprise application
export async function POST(request: NextRequest) {
  try {
    // Rate limit: unauthenticated endpoint that now fires an owner DM per POST —
    // cap it so a flood can't spam DMs or get the bot Discord-rate-limited.
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "unknown";
    const rateCheck = checkRateLimit(`enterprise-apply:${ip}`, 5, 60 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later.", retryAfter: rateCheck.retryAfter },
        { status: 429 },
      );
    }

    const body = await request.json();
    const { name, email, discordUsername, projectDescription, timeline, budgetRange } = body as {
      name: string;
      email: string;
      discordUsername?: string;
      projectDescription: string;
      timeline?: string;
      budgetRange?: string;
    };

    if (!name || !email || !projectDescription) {
      return NextResponse.json(
        { error: "Name, email, and project description are required" },
        { status: 400 },
      );
    }

    // Basic email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 },
      );
    }

    const application = await db.enterpriseApplication.create({
      data: {
        name,
        email,
        discordUsername: discordUsername || null,
        projectDescription,
        timeline: timeline || null,
        budgetRange: budgetRange || null,
      },
    });

    // High-intent: DM the owner via Astra (falls back to leads channel).
    void notifyOwner({
      kind: "lead",
      source: "enterprise_apply",
      intent: "high",
      title: "New Enterprise / done-for-you application",
      email,
      name,
      discordUsername,
      details: {
        Project: projectDescription,
        Timeline: timeline,
        Budget: budgetRange,
        "Application ID": application.id,
      },
    });

    return NextResponse.json({ id: application.id, status: "submitted" });
  } catch (error) {
    console.error("POST /api/enterprise/apply error:", error);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 },
    );
  }
}

