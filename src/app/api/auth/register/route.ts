import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  hashPassword,
  isStrongEnoughPassword,
  normalizeEmail,
  safeDisplayFromEmail,
  usernameFromEmail,
} from "@/lib/auth-crypto";
import { sendVerificationCodeEmail } from "@/lib/auth-emails";
import { recordAuthEvent } from "@/lib/auth-events";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { issueEmailCode } from "@/lib/auth-tokens";
import { linkReferralOnSignup } from "@/lib/referral";

function badRequest(message: string, status = 400) {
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

  if (!email || !email.includes("@")) {
    return badRequest("Enter a valid email address.");
  }

  if (!isStrongEnoughPassword(password)) {
    return badRequest("Use a password between 8 and 128 characters.");
  }

  const limit = await checkAuthRateLimit("signup", authRateLimitKey(request, email));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: limit.unavailable
          ? "Auth rate limiting is not configured."
          : "Too many signup attempts. Please try again later.",
      },
      {
        status: limit.unavailable ? 503 : 429,
        headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined,
      },
    );
  }

  const passwordHash = await hashPassword(password);
  const displayName = safeDisplayFromEmail(email);
  const username = usernameFromEmail(email);

  const existing = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      passwordHash: true,
      emailVerified: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  if (existing?.disabledAt) {
    return badRequest("This account cannot be used. Contact support.", 403);
  }

  let userId: string;
  if (existing) {
    // SECURITY: reject ANY already-verified account, including passwordless ones.
    // Discord-OAuth users and guest-checkout buyers have emailVerifiedAt set with
    // passwordHash = null; also gating on passwordHash let an attacker POST a
    // member's email + their own password, overwrite the hash, and sign in
    // immediately (password-login gates only on the verified flag). A verified
    // passwordless user adds a password via forgot-password, which proves inbox
    // ownership. Unverified accounts may still (re)set a hash below — login stays
    // blocked until the emailed code is redeemed, so there is no takeover path.
    if (existing.emailVerifiedAt ?? existing.emailVerified) {
      return badRequest("An account with this email already exists.", 409);
    }

    const updated = await db.user.update({
      where: { id: existing.id },
      data: { passwordHash },
      select: { id: true },
    });
    userId = updated.id;
  } else {
    const user = await db.user.create({
      data: {
        email,
        name: displayName,
        displayName,
        username,
        passwordHash,
      },
      select: { id: true },
    });
    userId = user.id;
    await linkReferralOnSignup(userId);
  }

  const code = await issueEmailCode(email);
  await sendVerificationCodeEmail(email, code);
  await recordAuthEvent({
    type: existing ? "signup.credentials.updated" : "signup.credentials",
    userId,
    request,
    metadata: { email },
  });

  return NextResponse.json({ ok: true });
}

