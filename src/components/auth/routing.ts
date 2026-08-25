import { localePathPrefix } from "@/i18n/config";

const AUTH_ORIGIN = "https://auth.fivemcoach.local";

function decodeForSafety(value: string): string | null {
  let decoded = value;
  try {
    for (let pass = 0; pass < 2; pass += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function normalizeLocalCallback(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(candidate)
  ) {
    return null;
  }

  const decoded = decodeForSafety(candidate);
  if (
    !decoded ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    return null;
  }

  try {
    const parsed = new URL(candidate, AUTH_ORIGIN);
    if (parsed.origin !== AUTH_ORIGIN) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function resolveAuthCallback(
  locale: string,
  requested?: unknown,
  serverFallback?: unknown,
): string {
  return (
    normalizeLocalCallback(requested) ??
    normalizeLocalCallback(serverFallback) ??
    `${localePathPrefix(locale)}/dashboard`
  );
}

export function authRouteWithCallback(
  locale: string,
  route: "/sign-in" | "/sign-up" | "/forgot-password",
  callbackUrl?: unknown,
): string {
  const href = `${localePathPrefix(locale)}${route}`;
  const safeCallback = normalizeLocalCallback(callbackUrl);
  if (!safeCallback) return href;
  return `${href}?callbackUrl=${encodeURIComponent(safeCallback)}`;
}

export function authErrorMessage(error: unknown): string | null {
  if (typeof error !== "string" || !error) return null;
  switch (error) {
    case "OAuthAccountNotLinked":
      return "That email is linked to another sign-in method. Use the method you chose first.";
    case "AccessDenied":
      return "Sign-in was cancelled or access was denied. You can try again.";
    case "Verification":
      return "That sign-in link is invalid or has expired. Request a new one.";
    case "Configuration":
      return "Sign-in is temporarily unavailable. Please try again later.";
    default:
      return "We could not complete sign-in. Please try again.";
  }
}
