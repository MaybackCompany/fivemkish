import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeEmail, verifyPassword } from "@/lib/auth-crypto";
import { createDatabaseSession } from "@/lib/auth-session";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { getSession } from "@/lib/permissions";
import { resolveDestination } from "@/lib/auth-routing";

function loginError(message = "Invalid email or password.", status = 401) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    locale?: string;
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";

  if (!email || !password) {
    return loginError();
  }

  const limit = await checkAuthRateLimit("signin", authRateLimitKey(request, email));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many sign-in attempts. Please try again later.",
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
      passwordHash: true,
      emailVerified: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  if (!user?.passwordHash) {
    await recordAuthEvent({
      type: "signin.password.failed",
      request,
      metadata: { email, reason: "not_found" },
    });
    return loginError();
  }

  const validPassword = await verifyPassword(password, user.passwordHash);
  if (!validPassword) {
    await recordAuthEvent({
      type: "signin.password.failed",
      userId: user.id,
      request,
      metadata: { email, reason: "bad_password" },
    });
    return loginError();
  }

  if (user.disabledAt) {
    await recordAuthEvent({
      type: "signin.password.failed",
      userId: user.id,
      request,
      metadata: { email, reason: "disabled" },
    });
    return loginError("This account is disabled. Contact support.", 403);
  }

  if (!(user.emailVerifiedAt ?? user.emailVerified)) {
    await recordAuthEvent({
      type: "signin.password.failed",
      userId: user.id,
      request,
      metadata: { email, reason: "unverified" },
    });
    return loginError("Verify your email before signing in.", 403);
  }

  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  await createDatabaseSession(user.id, request);

  // createDatabaseSession set the session-token cookie synchronously, so
  // getSession() hydrates the full session here. Route by membership (same
  // canonical check the dashboard gates on) so a free user goes straight to
  // /store instead of bouncing /dashboard -> /store.
  const session = await getSession();
  const locale = body?.locale ?? "en";
  return NextResponse.json({
    ok: true,
    redirectTo: await resolveDestination(session, locale),
  });
}

