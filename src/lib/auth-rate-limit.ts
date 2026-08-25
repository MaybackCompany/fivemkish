import { Redis } from "@upstash/redis";

type RateLimitName =
  | "signup"
  | "signin"
  | "password_reset_request"
  | "password_reset_submit"
  | "verification_resend"
  | "verification_submit"
  | "provider_link"
  | "public_lead_submit"
  | "enterprise_intake_submit"
  | "billing_write"
  | "wheel_claim"
  | "public_view"
  | "public_intake"
  | "public_build_request"
  | "public_cart_submit"
  | "public_api"
  | "member_write";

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
  // Public lead/contact capture. This must be durable across server instances;
  // the former in-memory one-hour bucket was reset by deploys and stale cleanup.
  public_lead_submit: { limit: 3, windowSeconds: 60 * 60 },
  // Public guest-writable intake: modest cap to stop table spam without blocking
  // a legit buyer who resubmits after a typo.
  enterprise_intake_submit: { limit: 5, windowSeconds: 60 * 10 },
  // Shared ceiling for authenticated and guest billing mutations. Individual
  // routes still validate ownership and eligibility; this only bounds replay
  // and Stripe/DB work from a single caller identity.
  billing_write: { limit: 30, windowSeconds: 60 * 10 },
  // Mystery-wheel claims mint real Stripe promotion codes and must be bounded
  // across instances, not only by the process-local fallback.
  wheel_claim: { limit: 5, windowSeconds: 60 * 60 },
  public_view: { limit: 30, windowSeconds: 60 * 10 },
  public_intake: { limit: 20, windowSeconds: 60 * 10 },
  public_build_request: { limit: 5, windowSeconds: 60 * 60 },
  public_cart_submit: { limit: 10, windowSeconds: 60 * 60 },
  // Belt-and-suspenders ceiling for public API reads and writes that do not
  // have a more specific route-level limiter.
  public_api: { limit: 120, windowSeconds: 60 },
  // Shared ceiling for every authenticated API mutation. Route-specific
  // billing/auth limits remain tighter where abuse has a direct side effect.
  member_write: { limit: 60, windowSeconds: 60 * 10 },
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
  // Cloudflare overwrites CF-Connecting-IP at the edge used by production.
  // Keep the other headers as local/non-CF fallbacks, but bound every value so
  // user-controlled headers cannot create unbounded or malformed Redis keys.
  const candidates = [
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for")?.split(",")[0],
  ];
  const safePart = (value: string | null | undefined): string | null => {
    const normalized = value?.trim() ?? "";
    if (!normalized || normalized.length > 128 || /[\x00-\x20\x7f]/.test(normalized)) {
      return null;
    }
    return normalized;
  };
  const ip = candidates.map(safePart).find(Boolean) ?? "unknown";
  const identity = safePart(email?.trim().toLowerCase()) ?? "unknown";
  return email ? `${ip}:${identity}` : ip;
}
