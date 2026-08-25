import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, isStrongEnoughPassword } from "@/lib/auth-crypto";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { consumeAuthToken } from "@/lib/auth-tokens";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    token?: string;
    password?: string;
  } | null;

  const token = body?.token ?? "";
  const password = body?.password ?? "";

  if (!token) {
    return NextResponse.json({ error: "Reset token is missing." }, { status: 400 });
  }

  if (!isStrongEnoughPassword(password)) {
    return NextResponse.json(
      { error: "Use a password between 8 and 128 characters." },
      { status: 400 },
    );
  }

  const limit = await checkAuthRateLimit(
    "password_reset_submit",
    authRateLimitKey(request),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many reset attempts. Please try again later.",
      },
      {
        status: limit.unavailable ? 503 : 429,
        headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
      },
    );
  }

  const email = await consumeAuthToken(token, "password_reset");
  if (!email) {
    return NextResponse.json(
      { error: "This reset link is invalid or expired." },
      { status: 400 },
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, disabledAt: true },
  });

  if (!user || user.disabledAt) {
    return NextResponse.json(
      { error: "This reset link cannot be used." },
      { status: 400 },
    );
  }

  const verifiedAt = new Date();
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      // The consumed reset token proves control of this inbox. Guest shells
      // intentionally stay unverified at intent time and become verified only
      // here, after a paid webhook has sent their single-use setup link.
      emailVerified: verifiedAt,
      emailVerifiedAt: verifiedAt,
    },
  });
  await db.session.deleteMany({ where: { userId: user.id } });
  await recordAuthEvent({
    type: "password_reset.completed",
    userId: user.id,
    request,
  });

  return NextResponse.json({ ok: true });
}
