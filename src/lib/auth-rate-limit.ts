import { Redis } from "@upstash/redis";

type RateLimitName =
  | "signup"
  | "signin"
  | "password_reset_request"
  | "password_reset_submit"
  | "verification_resend"
  | "verification_submit"
  | "provider_link"
  | "enterprise_intake_submit";

interface RateLimitResult {
  allowed: boolean;
  retryAfter?: number;
  unavailable?: boolean;
}

const LIMITS: Record<RateLimitName, { limit: number; windowSeconds: number }> = {
  signup: { limit: 5, windowSeconds: 60 * 10 },
  signin: { limit: 10, windowSeconds: 60 * 10 },
  password_reset_request: { limit: 4, windowSeconds: 60 * 30 },
  password_reset_submit: { limit: 6, windowSeconds: 60 * 30 },
  verification_resend: { limit: 3, windowSeconds: 60 * 30 },
  // Caps brute-force of the 6-digit code: 6 guesses per 10 min against a 10^6
  // space, inside a 10-min code TTL — vanishing odds, no `attempts` column.
  verification_submit: { limit: 6, windowSeconds: 60 * 10 },
  provider_link: { limit: 10, windowSeconds: 60 * 10 },
  // Public guest-writable intake: modest cap to stop table spam without blocking
  // a legit buyer who resubmits after a typo.
  enterprise_intake_submit: { limit: 5, windowSeconds: 60 * 10 },
};

let redis: Redis | null | undefined;

function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  return redis;
}

export async function checkAuthRateLimit(
  name: RateLimitName,
  key: string,
): Promise<RateLimitResult> {
  const client = getRedis();
  const limit = LIMITS[name];

  if (!client) {
    if (process.env.NODE_ENV === "production") {
      return { allowed: false, unavailable: true, retryAfter: 60 };
    }
    return { allowed: true };
  }

  const bucket = `auth:${name}:${key}`;
  const count = await client.incr(bucket);
  if (count === 1) {
    await client.expire(bucket, limit.windowSeconds);
  }

  if (count > limit.limit) {
    const ttl = await client.ttl(bucket);
    return {
      allowed: false,
      retryAfter: ttl > 0 ? ttl : limit.windowSeconds,
    };
  }

  return { allowed: true };
}

export function authRateLimitKey(request: Request, email?: string): string {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  return email ? `${ip}:${email}` : ip;
}

