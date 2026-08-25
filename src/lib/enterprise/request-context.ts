import { createHash } from "node:crypto";
import {
  buildFirstTouch,
  decodeFirstTouch,
  FIRST_TOUCH_COOKIE,
  sanitizeUtmValue,
  type FirstTouch,
} from "@/lib/attribution";
import { REFERRAL_COOKIE } from "@/lib/referral";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";
import type {
  EnterpriseAttributionTouch,
  EnterpriseRequestContext,
} from "@/lib/enterprise/types";

const MAX_COOKIE_HEADER = 8192;
const MAX_COOKIE_VALUE = 4096;
const MAX_REFERER = 2048;
const REFERRAL_RE = /^[A-Za-z0-9_-]{4,64}$/;

function cookie(header: string | null, name: string): string | undefined {
  if (!header || header.length > MAX_COOKIE_HEADER) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    return part.slice(separator + 1).trim().slice(0, MAX_COOKIE_VALUE);
  }
  return undefined;
}

function safePath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const path = value.replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, 120);
  return path.startsWith("/") ? path : undefined;
}

function safeTimestamp(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 40) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

function safeTouch(value: FirstTouch | null): EnterpriseAttributionTouch | null {
  if (!value) return null;
  const touch: EnterpriseAttributionTouch = {};
  const source = sanitizeUtmValue(value.source);
  const medium = sanitizeUtmValue(value.medium);
  const campaign = sanitizeUtmValue(value.campaign);
  const content = sanitizeUtmValue(value.content);
  const term = sanitizeUtmValue(value.term);
  const ts = safeTimestamp(value.ts);
  const path = safePath(value.path);

  if (source) touch.source = source;
  if (medium) touch.medium = medium;
  if (campaign) touch.campaign = campaign;
  if (content) touch.content = content;
  if (term) touch.term = term;
  if (ts) touch.ts = ts;
  if (path) touch.path = path;

  return Object.keys(touch).length > 0 ? touch : null;
}

function currentTouch(request: Request): EnterpriseAttributionTouch | null {
  const referer = request.headers.get("referer");
  if (!referer || referer.length > MAX_REFERER) return null;
  try {
    const url = new URL(referer);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return safeTouch(buildFirstTouch(url, null));
  } catch {
    return null;
  }
}

export function readEnterpriseRequestContext(request: Request): EnterpriseRequestContext {
  const cookieHeader = request.headers.get("cookie");
  if (cookie(cookieHeader, ANALYTICS_CONSENT_COOKIE) !== "accepted") {
    return {
      attribution: { firstTouch: null, currentTouch: null, referralCode: null },
    };
  }
  const firstTouch = safeTouch(
    decodeFirstTouch(cookie(cookieHeader, FIRST_TOUCH_COOKIE)),
  );
  const referralValue = cookie(cookieHeader, REFERRAL_COOKIE);

  return {
    attribution: {
      firstTouch,
      currentTouch: currentTouch(request),
      referralCode:
        referralValue && REFERRAL_RE.test(referralValue) ? referralValue : null,
    },
  };
}

function clientAddress(request: Request): string {
  const candidate =
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  if (candidate.length > 128 || /[\x00-\x20\x7f]/.test(candidate)) return "unknown";
  return candidate;
}

export function enterpriseRateLimitKey(request: Request): string {
  return createHash("sha256").update(clientAddress(request)).digest("hex").slice(0, 32);
}
