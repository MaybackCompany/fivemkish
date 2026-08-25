/**
 * Simple in-memory sliding-window rate limiter.
 * Uses IP-based tracking for API write operations.
 *
 * NOTE: This resets on server restart and doesn't persist across
 * serverless instances. For production at scale, use Upstash Rate Limit
 * or a Redis-backed solution. This is sufficient for initial protection.
 */

interface RateLimitEntry {
  tokens: number;
  lastRefill: number;
}

const store = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 10_000;

// Clean up stale entries every 5 minutes to prevent memory leaks
const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;

  const staleThreshold = now - 60 * 1000; // Remove entries older than 1 minute
  for (const [key, entry] of store) {
    if (entry.lastRefill < staleThreshold) {
      store.delete(key);
    }
  }

  // ponytail: this process-local fallback has a bounded memory ceiling; use
  // the Redis-backed limiter for strict cross-instance enforcement.
  if (store.size > MAX_ENTRIES) {
    const oldest = [...store.entries()]
      .sort(([, a], [, b]) => a.lastRefill - b.lastRefill)
      .slice(0, store.size - MAX_ENTRIES);
    for (const [key] of oldest) store.delete(key);
  }
}

/**
 * Check if a request should be rate-limited.
 * Uses a token bucket algorithm: `maxTokens` requests per `windowMs`.
 *
 * @returns { allowed: true } or { allowed: false, retryAfter: seconds }
 */
export function checkRateLimit(
  key: string,
  maxTokens: number = 30,
  windowMs: number = 60_000
): { allowed: true } | { allowed: false; retryAfter: number } {
  cleanup();

  const now = Date.now();
  const entry = store.get(key);

  if (!entry) {
    if (store.size >= MAX_ENTRIES) cleanup();
    if (store.size >= MAX_ENTRIES) {
      return { allowed: false, retryAfter: 60 };
    }
    store.set(key, { tokens: maxTokens - 1, lastRefill: now });
    return { allowed: true };
  }

  // Refill tokens based on elapsed time
  const elapsed = now - entry.lastRefill;
  const refillRate = maxTokens / windowMs;
  const refilled = Math.min(maxTokens, entry.tokens + elapsed * refillRate);

  if (refilled < 1) {
    const waitTime = Math.ceil((1 - refilled) / refillRate);
    return { allowed: false, retryAfter: Math.ceil(waitTime / 1000) };
  }

  store.set(key, { tokens: refilled - 1, lastRefill: now });
  return { allowed: true };
}
