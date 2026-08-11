import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/auth-crypto";
import { sendVerificationCodeEmail } from "@/lib/auth-emails";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { issueEmailCode } from "@/lib/auth-tokens";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    locale?: string;
  } | null;

  const email = normalizeEmail(body?.email ?? "");

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const limit = await checkAuthRateLimit(
    "verification_resend",
    authRateLimitKey(request, email),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many verification emails. Please try again later.",
      },
      {
        status: limit.unavailable ? 503 : 429,
        headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
      },
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      disabledAt: true,
      emailVerified: true,
      emailVerifiedAt: true,
    },
  });

  if (user && !user.disabledAt && !(user.emailVerifiedAt ?? user.emailVerified)) {
    const code = await issueEmailCode(email);
    await sendVerificationCodeEmail(email, code);
    await recordAuthEvent({
      type: "email_verification.resent",
      userId: user.id,
      request,
      metadata: { email },
    });
  }

  return NextResponse.json({ ok: true });
}

