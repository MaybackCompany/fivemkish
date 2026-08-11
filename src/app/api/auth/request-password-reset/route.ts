import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/auth-crypto";
import { sendPasswordResetEmail } from "@/lib/auth-emails";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { issueAuthToken } from "@/lib/auth-tokens";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    locale?: string;
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const locale = body?.locale ?? "en";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const limit = await checkAuthRateLimit(
    "password_reset_request",
    authRateLimitKey(request, email),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many reset requests. Please try again later.",
      },
      {
        status: limit.unavailable ? 503 : 429,
        headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
      },
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, disabledAt: true },
  });

  if (user && !user.disabledAt) {
    const token = await issueAuthToken(email, "password_reset");
    await sendPasswordResetEmail(email, token, locale, request.nextUrl.origin);
    await recordAuthEvent({
      type: "password_reset.requested",
      userId: user.id,
      request,
      metadata: { email },
    });
  }

  return NextResponse.json({ ok: true });
}

