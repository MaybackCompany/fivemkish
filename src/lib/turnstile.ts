// Server-side Cloudflare Turnstile verification.
//
// Graceful degrade: when TURNSTILE_SECRET_KEY is unset (or a placeholder), the
// check is SKIPPED so forms keep working before keys are provisioned (mirrors
// the RESEND placeholder pattern in src/lib/email.ts). Once the secret is set,
// a missing or invalid token is rejected (fail-closed).

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function realSecret(): string | undefined {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || secret === "placeholder" || secret.length < 8) return undefined;
  return secret;
}

/** True when Turnstile is configured and will be enforced. */
export function turnstileEnabled(): boolean {
  return Boolean(realSecret());
}

/**
 * Verify a Turnstile token. Returns true when verification passes OR when
 * Turnstile is not configured (skipped). Returns false only when enforcement is
 * on and the token is missing/invalid/unverifiable.
 */
export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string,
): Promise<boolean> {
  const secret = realSecret();
  if (!secret) return true; // not configured → skip
  if (!token) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp && remoteIp !== "unknown") body.set("remoteip", remoteIp);

    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    // CF unreachable while enforcement is on → fail closed.
    return false;
  }
}

