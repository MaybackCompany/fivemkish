import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/auth-crypto";
import { consumeEmailCode } from "@/lib/auth-tokens";
import { createDatabaseSession } from "@/lib/auth-session";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { getSession } from "@/lib/permissions";
import { resolveDestination } from "@/lib/auth-routing";
import { COOKIE_LOCALE, DEFAULT_LOCALE, LOCALES } from "@/i18n/config";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    code?: string;
    locale?: string;
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const code = (body?.code ?? "").trim();
  const cookieLocale = request.cookies.get(COOKIE_LOCALE)?.value;
  const locale =
    body?.locale ??
    (cookieLocale && (LOCALES as readonly string[]).includes(cookieLocale)
      ? cookieLocale
      : DEFAULT_LOCALE);

  if (!email || !/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the 6-digit code from your email." },
      { status: 400 },
    );
  }

  // Brute-force cap (the code is only 10^6 wide). Check BEFORE consuming so a
  // flood of guesses is throttled, not just the first valid hit.
  const limit = await checkAuthRateLimit(
    "verification_submit",
    authRateLimitKey(request, email),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many attempts. Request a new code and try again later.",
      },
      {
        status: limit.unavailable ? 503 : 429,
        headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
      },
    );
  }

  const ok = await consumeEmailCode(email, code);
  if (!ok) {
    await recordAuthEvent({
      type: "email.verify_code.failed",
      request,
      metadata: { email },
    });
    return NextResponse.json(
      { error: "That code is invalid or expired. Request a new one." },
      { status: 400 },
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, disabledAt: true },
  });

  if (!user || user.disabledAt) {
    return NextResponse.json(
      { error: "This account cannot be verified. Contact support." },
      { status: 400 },
    );
  }

  const verifiedAt = new Date();
  await db.user.update({
    where: { id: user.id },
    data: {
      emailVerified: verifiedAt,
      emailVerifiedAt: verifiedAt,
      lastLoginAt: verifiedAt,
    },
  });
  await recordAuthEvent({
    type: "email.verified",
    userId: user.id,
    request,
    metadata: { email },
  });
  await createDatabaseSession(user.id, request);

  // createDatabaseSession set the session cookie synchronously, so getSession()
  // hydrates the full session for the canonical membership routing below.
  const session = await getSession();
  return NextResponse.json({
    ok: true,
    redirectTo: await resolveDestination(session, locale),
  });
}

