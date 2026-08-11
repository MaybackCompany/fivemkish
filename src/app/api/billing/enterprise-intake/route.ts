import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";

export async function POST(req: NextRequest) {
  try {
    // Public (guest-writable) endpoint: rate-limit by IP so it can't be used to
    // spam the enterprise_application table.
    const limit = await checkAuthRateLimit("enterprise_intake_submit", authRateLimitKey(req));
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: limit.unavailable
            ? "Rate limiting is not configured."
            : "Too many submissions. Please try again later.",
        },
        {
          status: limit.unavailable ? 503 : 429,
          headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
        },
      );
    }

    const body = await req.json();

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const goals = typeof body.goals === "string" ? body.goals.trim().slice(0, 2000) : "";
    const projectDescription = typeof body.projectDescription === "string" ? body.projectDescription.trim().slice(0, 2000) : "";
    const language = typeof body.language === "string" ? body.language.trim().slice(0, 100) : "";

    if (!email || !goals || !projectDescription || !language) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    await db.enterpriseApplication.create({
      data: {
        name: (typeof body.discordUsername === "string" && body.discordUsername.trim()) || email.split("@")[0],
        email,
        discordUsername: typeof body.discordUsername === "string" ? body.discordUsername.trim().slice(0, 100) : null,
        goals,
        projectDescription,
        language,
        timezone: typeof body.timezone === "string" ? body.timezone.trim().slice(0, 100) : null,
        availability: typeof body.availability === "string" ? body.availability.trim().slice(0, 100) : null,
        teamSize: typeof body.teamSize === "string" ? body.teamSize.trim().slice(0, 20) : null,
        status: "pending",
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to save intake" }, { status: 500 });
  }
}

