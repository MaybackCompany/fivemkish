import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { authRateLimitKey, checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { routing } from "@/i18n/routing";
import {
  LOCALES,
  DEFAULT_LOCALE,
  COUNTRY_CURRENCY,
  COUNTRY_LOCALE,
  COOKIE_LOCALE,
  COOKIE_CURRENCY,
  COOKIE_CURRENCY_SOURCE,
  COOKIE_MAX_AGE,
  isCurrencyAllowedForCountry,
  localePathPrefix,
  stripDefaultLocalePrefix,
  type Locale,
} from "@/i18n/config";
// Canonical public-route registry (plain data, Edge-safe — no heavy deps).
// Single source of truth shared with sitemap.ts, robots.ts, gen-llms-txt.mjs.
import {
  CACHEABLE_CONTENT_PREFIXES,
  isPublicPagePath,
  liveLocalesForPath,
} from "@/lib/public-routes";
import { CRAWLER_UA } from "@/lib/crawler-ua";
// Legacy 301 maps (plain data, Edge-safe) — shared with sitemap.ts so
// redirecting slugs are excluded from the sitemap by construction.
import {
  LEGACY_BLOG_SLUGS,
  LEGACY_PAGE_PATHS,
  RETIRED_LOCALE_PREFIXES,
} from "@/lib/legacy-redirects";
import {
  buildFirstTouch,
  encodeFirstTouch,
  FIRST_TOUCH_COOKIE,
  FIRST_TOUCH_MAX_AGE,
} from "@/lib/attribution";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

const REFERRAL_COOKIE = "qu_ref";
const REFERRAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const AUTH_MARKER_COOKIE = "qu_auth";

const intlMiddleware = createIntlMiddleware(routing);

// Canonical session-token cookie names. MUST stay in sync with
// AUTH_SESSION_COOKIE_NAMES in src/lib/auth-session.ts. They are duplicated as
// an inline literal here on purpose: this module runs in the Edge middleware
// runtime, and importing auth-session.ts would pull in Prisma / next/headers /
// node:crypto, which the Edge runtime cannot load. The proxy only needs the
// names to detect presence, never to mint a cookie, so a literal is safe.
const AUTH_COOKIE_NAMES = [
  "__Secure-authjs.session-token",
  "authjs.session-token",
  "__Host-authjs.session-token",
];

function hasAuthSessionCookie(req: NextRequest): boolean {
  // Presence-only check: under the cloudflared tunnel the origin may see either
  // the secure-prefixed or plain name, so we accept ANY candidate being set.
  // The authoritative validation (row exists, not revoked/expired) happens in
  // permissions.getSession(); the proxy gate is a cheap fast-fail only.
  return AUTH_COOKIE_NAMES.some((name) => Boolean(req.cookies.get(name)?.value));
}

function isDevAuthBypass(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.ENABLE_DEV_AUTH_BYPASS === "true"
  );
}

/**
 * Strip a leading locale segment from a pathname, returning the unprefixed
 * path. `/en/about` → `/about`, `/ar/` → `/`, `/api/foo` → `/api/foo`.
 */
function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/([a-zA-Z-]+)(?:\/|$)/);
  if (!match) return pathname;
  const seg = match[1];
  if ((LOCALES as readonly string[]).includes(seg)) {
    const rest = pathname.slice(seg.length + 1);
    return rest === "" ? "/" : rest;
  }
  return pathname;
}

// Search + AI crawlers. Matched to give them a deterministic, cookie-free
// response: any Set-Cookie makes a response uncacheable at the Cloudflare edge,
// so writing session cookies on every bot hit was the real cause of
// Cf-Cache-Status: DYNAMIC sitewide. Bots also must resolve to the default
// locale, never geo (a Frankfurt datacenter IP was leaking cookieless bots to
// /de/sign-in).
// Moved to src/lib/crawler-ua.ts (imported above) so the RETRIEVAL_BOTS parity
// test can reach it: importing this module from vitest pulls next-intl's
// middleware, which cannot resolve `next/server` outside Next. Same edge-safe
// plain-data contract as public-routes.ts.

// Next.js RSC / flight requests carry the `RSC: 1` header (link prefetch +
// client-side navigation). Cloudflare ignores `Vary: rsc`, so if one of these
// `text/x-component` flight responses gets edge-cached under the clean URL, CF
// then serves it to EVERY visitor (users + crawlers) as a broken non-HTML body
// instead of the page. Observed live poisoning of /en/blog (2026-07-12): origin
// served HTML, CF HIT served the flight stream. Force RSC responses uncacheable
// so only genuine document responses ever fill the edge cache.
function isRscRequest(req: NextRequest): boolean {
  return (
    req.headers.get("rsc") === "1" ||
    req.headers.has("next-router-prefetch") ||
    req.headers.has("next-router-state-tree")
  );
}

function resolveLocaleAndCurrency(req: NextRequest): {
  locale: Locale;
  currency: string;
  country: string | null;
  needsCookieWrite: boolean;
} {
  // Crawlers: deterministic en/EUR, no cookie write -> edge-cacheable + no /de leak.
  // EUR (not USD) so crawlers/AI see the founder-locked EUR prices that match the
  // EUR Product/Offer JSON-LD; a USD/EUR mismatch would flag the structured data.
  if (CRAWLER_UA.test(req.headers.get("user-agent") ?? "")) {
    return { locale: DEFAULT_LOCALE, currency: "EUR", country: null, needsCookieWrite: false };
  }

  const existingLocale = req.cookies.get(COOKIE_LOCALE)?.value as
    | Locale
    | undefined;
  const existingCurrency = req.cookies.get(COOKIE_CURRENCY)?.value;
  const currencySource = req.cookies.get(COOKIE_CURRENCY_SOURCE)?.value;

  const validLocale =
    existingLocale && (LOCALES as readonly string[]).includes(existingLocale)
      ? existingLocale
      : null;
  const validCurrency = existingCurrency && /^[A-Z]{3}$/.test(existingCurrency)
    ? existingCurrency
    : null;

  const country =
    req.headers.get("x-vercel-ip-country") ??
    req.headers.get("cf-ipcountry") ??
    null;

  const currencyFromCountry =
    country && COUNTRY_CURRENCY[country] ? COUNTRY_CURRENCY[country] : null;

  // Geo-gate: if the cookie currency is PPP-gated (INR/BRL/MXN/MAD/UAH/HUF)
  // and the detected country isn't in that gated set, the cookie is being
  // used for arbitrage (or is stale from travel). Force a refresh to the
  // country's default currency — even if the cookie was marked "user".
  const cookieCurrencyIllegal =
    validCurrency != null &&
    !isCurrencyAllowedForCountry(validCurrency, country);

  // Auto-sourced currency cookies (or legacy cookies with no source marker)
  // refresh whenever geo says a different currency. Explicit user picks are
  // sticky. This fixes travelers / misdetects / stale cookies from prior visits.
  const shouldRefreshAuto =
    validCurrency &&
    currencySource !== "user" &&
    currencyFromCountry &&
    currencyFromCountry !== validCurrency;

  if (validLocale && validCurrency && !shouldRefreshAuto && !cookieCurrencyIllegal) {
    return {
      locale: validLocale,
      currency: validCurrency,
      country,
      needsCookieWrite: false,
    };
  }

  // Resolve locale: cookie → geo → Accept-Language → default.
  // Cookie always wins, so an explicit LocaleSwitcher pick stays sticky.
  const geoLocale = country ? COUNTRY_LOCALE[country] : undefined;
  const acceptLangPrimary = req.headers
    .get("accept-language")
    ?.split(",")[0]
    ?.trim()
    .split(";")[0]
    ?.split("-")[0]
    ?.toLowerCase();
  const headerLocale = acceptLangPrimary
    ? (LOCALES as readonly string[]).find(
        (l) => l.toLowerCase().split("-")[0] === acceptLangPrimary,
      ) as Locale | undefined
    : undefined;
  const locale: Locale =
    validLocale ?? geoLocale ?? headerLocale ?? DEFAULT_LOCALE;

  // Resolve currency: country (refresh / illegal-cookie path) → cookie → country → USD.
  const currency: string = (shouldRefreshAuto || cookieCurrencyIllegal)
    ? (currencyFromCountry ?? "USD")
    : (validCurrency ?? currencyFromCountry ?? "USD");

  return { locale, currency, country, needsCookieWrite: true };
}

// CACHEABLE_CONTENT_PREFIXES + PUBLIC_PAGE_PATHS now live in
// @/lib/public-routes (imported above). Public content pages with no per-user
// data get Set-Cookie stripped for anonymous visitors so Cloudflare can
// edge-cache the HTML; see the registry for the full rationale + entry comments.

function isCacheableContentPath(pathname: string): boolean {
  const p = stripLocale(pathname);
  return CACHEABLE_CONTENT_PREFIXES.some((c) => p.startsWith(c));
}

function attachSessionCookies(
  req: NextRequest,
  res: NextResponse,
  locale: Locale,
  currency: string,
  country: string | null,
  needsCookieWrite: boolean,
  // Original (pre-intl-rewrite) pathname, passed only by the page-serving call
  // so anon content pages can skip cookie writes entirely. req.nextUrl.pathname
  // is unreliable here (next-intl rewrites it).
  originalPathname = "",
): NextResponse {
  // Crawlers: strip ALL Set-Cookie (incl. next-intl's NEXT_LOCALE) and write
  // none, so the response carries no cookie and Cloudflare can cache it at the
  // edge. A single Set-Cookie was making every HTML response Cf-Cache: DYNAMIC.
  if (CRAWLER_UA.test(req.headers.get("user-agent") ?? "")) {
    res.headers.delete("set-cookie");
    return res;
  }

  // RSC / flight responses must NEVER be edge-cached (see isRscRequest): a
  // cached flight variant is served as a broken text/x-component body to
  // everyone. Force uncacheable and skip the cacheable-content strip below so
  // only real HTML document responses fill Cloudflare's cache.
  if (isRscRequest(req)) {
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  // Referral — MUST be read before the cacheable-content cookie strip below.
  // Affiliates' most common links are content URLs (/blog/x?ref=CODE); the
  // strip used to run first and silently dropped the referral cookie for every
  // logged-out visitor on those pages (confirmed P1, 2026-07-10). A ?ref
  // request is personalized anyway (the query string is part of the CF cache
  // key), so keeping Set-Cookie on it does not hurt clean-URL cacheability.
  const ref = req.nextUrl.searchParams.get("ref");
  const settingReferralCookie =
    Boolean(ref && /^[A-Za-z0-9_-]{4,64}$/.test(ref)) &&
    req.cookies.get(REFERRAL_COOKIE)?.value !== ref;
  if (settingReferralCookie && ref) {
    res.cookies.set(REFERRAL_COOKIE, ref, {
      maxAge: REFERRAL_COOKIE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      httpOnly: false,
    });
  }

  // First-touch attribution (T1.11) — same placement and same reasoning as the
  // referral cookie above: it MUST be written before the cacheable-content
  // cookie strip, or every tagged campaign landing on a blog URL would lose its
  // attribution exactly the way ?ref did in the 2026-07-10 P1.
  //
  // Only written for explicit UTM tags, never from Referer alone. A ?utm_
  // request carries a query string, so it is already outside the edge cache and
  // Set-Cookie costs nothing; writing on a bare Referer would make the FIRST
  // visit of most anonymous readers uncacheable, which is too high a price.
  // Referer-based first touch is captured client-side instead, where it does
  // not touch the CDN — see src/components/FirstTouch.tsx.
  //
  // Never overwritten: first touch means first. A later campaign click must not
  // steal credit from the channel that actually introduced the visitor.
  const hasUtm = req.nextUrl.searchParams.has("utm_source") || req.nextUrl.searchParams.has("utm_campaign");
  const settingFirstTouchCookie =
    !isNorthStarPreviewPath(req.nextUrl.pathname) &&
    hasUtm &&
    !req.cookies.get(FIRST_TOUCH_COOKIE);
  if (settingFirstTouchCookie) {
    const touch = buildFirstTouch(req.nextUrl, req.headers.get("referer"));
    if (touch) {
      res.cookies.set(FIRST_TOUCH_COOKIE, encodeFirstTouch(touch), {
        maxAge: FIRST_TOUCH_MAX_AGE,
        path: "/",
        // lax so the cookie survives the cross-site return trips attribution is
        // about, including the OTP/login round trip.
        sameSite: "lax",
        // Readable by the client mirror, which reconciles localStorage with it.
        httpOnly: false,
      });
    }
  }

  // Anonymous visitor on a public content page (no per-user data): write NO
  // cookies and strip next-intl's, so Cloudflare edge-caches the HTML. Must run
  // BEFORE the remaining cookie writes below — deleting the header after
  // res.cookies.set() doesn't work, Next re-serializes the cookie store on
  // finalization. Logged-in users keep cookies; pricing/store/checkout/landing/
  // school are excluded; a fresh ?ref referral write is exempt (see above).
  if (
    originalPathname &&
    !hasAuthSessionCookie(req) &&
    !settingReferralCookie &&
    !settingFirstTouchCookie &&
    isCacheableContentPath(originalPathname)
  ) {
    res.headers.delete("set-cookie");
    return res;
  }

  // Locale + currency (only set if we computed them fresh)
  if (needsCookieWrite) {
    res.cookies.set(COOKIE_LOCALE, locale, {
      maxAge: COOKIE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      httpOnly: false,
    });
    res.cookies.set(COOKIE_CURRENCY, currency, {
      maxAge: COOKIE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      httpOnly: false,
    });
    // Only brand this as auto-sourced if the user hasn't already set "user".
    // That way a user's explicit pick survives across re-resolutions above.
    const existingSource = req.cookies.get(COOKIE_CURRENCY_SOURCE)?.value;
    if (existingSource !== "user") {
      res.cookies.set(COOKIE_CURRENCY_SOURCE, "auto", {
        maxAge: COOKIE_MAX_AGE,
        path: "/",
        sameSite: "lax",
        httpOnly: false,
      });
    }
    // (2026-07-26) The `qu_geo_new` write lived here to feed a WelcomeGeoToast
    // that was never built, so the cookie was set on every fresh detect and
    // read by nothing. Removed with the component still unwritten; if a
    // "this page is available in Francais" offer is ever added, re-add the
    // write next to it rather than ahead of it.
  }

  if (country) {
    // Non-httpOnly so client code can read for analytics, short-lived.
    res.cookies.set("qu_country", country, {
      maxAge: COOKIE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      httpOnly: false,
    });
  }

  if (hasAuthSessionCookie(req)) {
    res.cookies.set(AUTH_MARKER_COOKIE, "1", {
      maxAge: 90 * 24 * 60 * 60,
      path: "/",
      sameSite: "lax",
      httpOnly: false,
    });
  } else if (req.cookies.get(AUTH_MARKER_COOKIE)?.value) {
    res.cookies.delete(AUTH_MARKER_COOKIE);
  }

  return res;
}

// Legacy 301 maps (LEGACY_BLOG_SLUGS + LEGACY_PAGE_PATHS) live in the shared
// Edge-safe registry so sitemap.ts can exclude every redirecting slug — a
// republished legacy DB row must never ship a redirecting sitemap URL.

async function handleProxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Legacy-domain consolidation (SEO/GEO audits P0). quasaruniversity.com and
  // quasaracademy.dev are aliases that serve this exact app, so they duplicate
  // fivemcoach content, split link equity, and let AI engines cite our copy on
  // dead brands with no checkout. 301 every request to canonical fivemcoach.com
  // (owner lock 2026-07-10, reconfirmed 2026-07-12: fivemcoach is the supreme
  // site). Quasar Store (scripts) stays separate. The planned starterkit access
  // lane (DECISIONS 2026-07-10) is unaffected: it gates by Discord role on
  // fivemcoach itself, not by which legacy domain the visitor arrived from.
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  if (
    host === "quasaruniversity.com" ||
    host === "www.quasaruniversity.com" ||
    host === "quasaracademy.dev" ||
    host === "www.quasaracademy.dev"
  ) {
    // localePrefix "as-needed" (2026-08-10): "/" IS the canonical home, and a
    // legacy /en/* deep link is stripped here so the hop count stays at one —
    // bouncing through fivemcoach.com/en/* would add a second 308.
    const target = new URL(
      stripDefaultLocalePrefix(pathname) + req.nextUrl.search,
      "https://fivemcoach.com",
    );
    return NextResponse.redirect(target, 301);
  }

  // Canonical host: 301 www -> apex. The cloudflared tunnel points BOTH
  // www.fivemcoach.com and fivemcoach.com at this app, so without this www
  // serves a full duplicate of the site (split link equity, no single canonical
  // host signal, and www had no 301 at the edge — the CF token cannot write a
  // redirect rule). Runs before locale resolution; path + query preserved so a
  // deep www link lands on the same apex URL.
  if (host === "www.fivemcoach.com") {
    // Same single-hop rule as the legacy domains above: "/" is canonical and
    // /en/* deep links land directly on the unprefixed twin.
    const target = new URL(
      stripDefaultLocalePrefix(pathname) + req.nextUrl.search,
      "https://fivemcoach.com",
    );
    return NextResponse.redirect(target, 301);
  }

  // PostHog reverse proxy — hand off to next.config rewrites without touching
  // locale routing. Must run before locale resolution or next-intl will prefix
  // /ingest with a locale and break the rewrite.
  if (pathname.startsWith("/ingest/")) {
    return NextResponse.next();
  }

  // .well-known paths (Apple Pay domain association, etc.) must pass through
  // untouched so Stripe / Apple can verify domain ownership.
  if (pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }

  // Resolve locale/currency once, up front — before any early returns.
  const { locale, currency, country, needsCookieWrite } =
    resolveLocaleAndCurrency(req);

  // Static assets and SEO files: no locale routing, no auth check.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/logos/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/animations/") ||
    pathname.startsWith("/designjoy/") ||
    pathname.startsWith("/fonts/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/og" ||
    /\.(png|jpg|jpeg|gif|svg|webp|avif|ico|woff|woff2|ttf|otf|eot|mp4|webm|lottie|txt|xml|json|webmanifest)$/i.test(
      pathname,
    )
  ) {
    return attachSessionCookies(
      req,
      NextResponse.next(),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // API routes bypass locale routing — they are not locale-prefixed.
  if (pathname.startsWith("/api/")) {
    const publicApiPrefixes = [
      "/api/auth",
      "/api/leads",
      "/api/mistakes", // lead-magnet email capture (self rate-limits)
      "/api/server-cost", // "FiveM server cost" lead-magnet email capture (self rate-limits)
      "/api/webhooks",
      "/api/products",
      "/api/abandoned-cart",
      "/api/billing/tiers",
      "/api/billing/checkout/return",
      // Guest checkout: the intent routes accept an unauthenticated buyer who
      // supplies an email and self-enforce the auth/guest rules + rate limiting
      // (see guest-checkout.ts + the routes). They must bypass the proxy's
      // blanket auth gate or guests can never reach payment.
      "/api/billing/intent",
      "/api/billing/products/intent",
      // Guest cart checkout self-enforces guest email + validation like the two
      // intent siblings above; without this it 401s guests into an email retry
      // loop and they can never pay.
      "/api/billing/cart-checkout",
      // Read-only Stripe coupon lookup; guests must reach it to apply promo /
      // affiliate codes during guest checkout.
      "/api/billing/promo/validate",
      // Enterprise scoping intake for guest buyers. Now unauth-writable, so the
      // route self-guards with checkAuthRateLimit.
      "/api/billing/enterprise-intake",
      "/api/cron",
      "/api/banner", // public promo ticker — was 401-gated, logging a console error
      "/api/health",
      "/api/intake",
      // /build is public: the request endpoint self-guards with validation + a
      // honeypot (the old BUILD_CONFIG_KEY gate is gone).
      "/api/build-request",
    ];
    // EXACT matches only — "/api/services" must NOT be a prefix or it would
    // also un-wall /api/services/tickets/*. The catalog route hides member-only
    // services from non-members itself (requireMembership split inside).
    const publicApiExact = new Set(["/api/billing/products", "/api/services"]);
    const isPublicApi =
      publicApiExact.has(pathname) ||
      publicApiPrefixes.some((p) => pathname.startsWith(p));

    if (
      pathname.startsWith("/api/auth/signin") ||
      pathname.startsWith("/api/auth/callback")
    ) {
      const result = await checkAuthRateLimit(
        "provider_link",
        authRateLimitKey(req),
      );
      if (!result.allowed) {
        return NextResponse.json(
          {
            error: result.unavailable
              ? "Auth rate limiting is not configured."
              : "Too many provider attempts. Please try again later.",
          },
          {
            status: result.unavailable ? 503 : 429,
            headers: result.retryAfter
              ? { "Retry-After": String(result.retryAfter) }
              : undefined,
          },
        );
      }
    }

    if (isPublicApi) {
      return attachSessionCookies(
        req,
        NextResponse.next(),
        locale,
        currency,
        country,
        needsCookieWrite,
      );
    }

    if (!isDevAuthBypass() && !hasAuthSessionCookie(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit writes
    if (
      req.method !== "GET" &&
      req.method !== "HEAD" &&
      req.method !== "OPTIONS"
    ) {
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        req.headers.get("x-real-ip") ??
        "unknown";
      const result = checkRateLimit(`write:${ip}`, 30, 60_000);
      if (!result.allowed) {
        return NextResponse.json(
          { error: "Too many requests. Please try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(result.retryAfter) },
          },
        );
      }
    }

    return attachSessionCookies(
      req,
      NextResponse.next(),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Vanity referral links (/r/<code>) live outside the locale tree. The route
  // handler 302s to /?ref=<code>; the follow-up request writes the qu_ref
  // cookie above. No locale prefix, no auth.
  if (pathname.startsWith("/r/")) {
    return attachSessionCookies(
      req,
      NextResponse.next(),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Tagged outbound links (/go/<target>) live outside the locale tree too. The
  // route handler 302s to Tebex/Discord/YouTube. Without this bypass the block
  // below would treat /go/tebex as a page, prefix it to /en/go/tebex, and 404
  // every outbound link on the site.
  if (pathname.startsWith("/go/")) {
    return attachSessionCookies(
      req,
      NextResponse.next(),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Page routes: strip locale to determine which app section this is.
  const unprefixed = stripLocale(pathname);

  // Retired /en/* URL space (localePrefix "as-needed", 2026-08-10). The entire
  // pre-migration index lives under /en/*; permanent 308 every request — ALL
  // user agents, query preserved — to the unprefixed twin so Google
  // re-canonicalizes onto the bare URLs (301/308 are canonicalization signals;
  // 307 is not). Placed BEFORE the legacy maps: /en/<legacy> is a deliberate
  // 2-hop chain (308 strip, then 301 map), asserted by scripts/check-seo-urls.
  // Keep this map indefinitely — same retirement rule as
  // RETIRED_LOCALE_PREFIXES (only when GSC shows no /en impressions).
  if (
    pathname === `/${DEFAULT_LOCALE}` ||
    pathname.startsWith(`/${DEFAULT_LOCALE}/`)
  ) {
    const target = new URL(
      `${stripDefaultLocalePrefix(pathname)}${req.nextUrl.search}`,
      req.url,
    );
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 308),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Crawler URL-space canonicalization (SEO audit 2026-07-12, retargeted
  // 2026-08-10): any non-en locale prefix whose translation is NOT live
  // collapses to its unprefixed twin for bots, so duplicate locale trees don't
  // burn crawl budget. Users are untouched. The old crawler-only "/" -> /en
  // 308 is gone: "/" now serves the English homepage as a 200 to everyone.
  if (CRAWLER_UA.test(req.headers.get("user-agent") ?? "")) {
    const botLocaleSeg = pathname.split("/")[1] ?? "";
    if (
      (LOCALES as readonly string[]).includes(botLocaleSeg) &&
      botLocaleSeg !== DEFAULT_LOCALE &&
      // Multilingual exemption (plan 2026-07-12): a path whose translation is
      // live for this locale (LOCALIZED_PATHS) must NOT collapse — it
      // self-canonicalizes and is advertised via hreflang + sitemap.
      !liveLocalesForPath(unprefixed).includes(botLocaleSeg)
    ) {
      const rest = pathname.slice(botLocaleSeg.length + 1) || "/";
      const target = new URL(`${rest}${req.nextUrl.search}`, req.url);
      return attachSessionCookies(
        req,
        NextResponse.redirect(target, 308),
        locale,
        currency,
        country,
        needsCookieWrite,
      );
    }
  }

  // Legacy redirects must keep the locale the URL was requested under
  // (/en/blog/x stays /en/...), not the visitor's geo locale — the indexed
  // URLs are /en and a cookieless German visitor must not be bounced to /de.
  // Unprefixed requests fall back to the DEFAULT locale, never the resolved
  // (geo/cookie) one: these are 301s, and a permanent redirect whose target
  // varies by requester (German IP -> /de/pricing, crawler -> /en/pricing) is
  // cache-poisonous and splits the signal Google consolidates on. Verified
  // live 2026-07-16: /benefits 301'd to /de/pricing from a DE IP.
  const pathLocaleSeg = pathname.split("/")[1] ?? "";
  const redirectLocale = (LOCALES as readonly string[]).includes(pathLocaleSeg)
    ? pathLocaleSeg
    : DEFAULT_LOCALE;
  // "" for en, "/es" etc. otherwise — every legacy target below must emit
  // unprefixed en URLs or each redirect gains a pointless second 308 hop.
  const redirectPrefix = localePathPrefix(redirectLocale);

  // Retired locale prefixes (2026-07-26 cut 9 -> 5). ru/nl/hu/ar were live,
  // crawlable URL prefixes for months: noindexed, but fetched and followed.
  // Once they leave LOCALES, next-intl stops recognising the segment and
  // treats it as a path — /ru/pricing would resolve as /en/ru/pricing and 404,
  // dumping every one of those URLs. 301 them to the /en twin instead, which
  // is where their canonical already pointed.
  //
  // 301 (not 308) and a target derived only from the REQUESTED path, never the
  // geo/cookie locale — same invariant as the legacy maps above.
  //
  // Keep this map after the locales are removed from LOCALES: it is the only
  // thing standing between those indexed URLs and a 404. Retire it only once
  // Search Console shows no impressions for the prefixes.
  if (RETIRED_LOCALE_PREFIXES.has(pathLocaleSeg)) {
    const rest = pathname.slice(pathLocaleSeg.length + 1) || "/";
    const target = new URL(`${rest}${req.nextUrl.search}`, req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 301),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Legacy blog slugs (quasaruniversity-era taxonomy + Blog OS renames).
  // Google still indexes these URLs; without a mapping they render the
  // streaming "Not found" shell and the link equity dies. 301 each to its
  // live equivalent so the equity lands on the canonical article.
  if (unprefixed.startsWith("/blog/")) {
    const legacyTarget = LEGACY_BLOG_SLUGS[unprefixed.slice("/blog/".length)];
    if (legacyTarget) {
      const target = new URL(`${redirectPrefix}/blog/${legacyTarget}`, req.url);
      return attachSessionCookies(
        req,
        NextResponse.redirect(target, 301),
        locale,
        currency,
        country,
        needsCookieWrite,
      );
    }
  }

  // Legacy quasaruniversity page paths still in Google's index. fivemcoach
  // has no equivalent route, so send each to the nearest live surface.
  const legacyPageTarget = LEGACY_PAGE_PATHS[unprefixed];
  if (legacyPageTarget) {
    const target = new URL(`${redirectPrefix}${legacyPageTarget}`, req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 301),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // 2026-07-13 catalog merge: /build-my-fivem-server folded into the unified
  // /services catalog (the 3 outcome packages are the featured anchor row there).
  // Both the short alias /build and the full path 301 straight to /services in a
  // single hop. Query + locale preserved; the middleware 301 fires before gating
  // and is cache-independent.
  if (unprefixed === "/build" || unprefixed === "/build-my-fivem-server") {
    const target = new URL(`${redirectPrefix}/services${req.nextUrl.search}`, req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 301),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Receipts now live in the billing hub's History tab.
  // Uses redirectLocale, not the geo/cookie locale: this is a 308 (permanent,
  // cacheable), so a target that varies by requester IP is the same
  // cache-poisoning bug the 2026-07-16 /benefits incident produced.
  if (unprefixed === "/receipts") {
    const target = new URL(`${redirectPrefix}/billing#history`, req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 308),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // /about is a real page again (E-E-A-T authority page); /about-us has its
  // own redirect-to-/about page. Only truly retired paths belong here.
  const retiredLandingPaths = new Set([
    "/sample-audit",
    "/support-boundaries",
  ]);
  if (retiredLandingPaths.has(unprefixed)) {
    // Permanent redirect: use redirectLocale (locale of the requested URL, en
    // fallback), never the geo/cookie locale — see the invariant above.
    const target = new URL(redirectPrefix || "/", req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 308),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  if (unprefixed === "/login") {
    // /login is retired for good: permanent 308 with redirectLocale (locale of
    // the requested URL, en fallback), matching the LEGACY_PAGE_PATHS pattern —
    // a geo-varying permanent redirect is cache-poisonous (invariant above).
    const target = new URL(`${redirectPrefix}/sign-in`, req.url);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 308),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Public page allowlist (PUBLIC_PAGE_PATHS) + its matcher live in the shared
  // registry @/lib/public-routes. isPublicPagePath applies the identical rule:
  // exact-match for "/" (home), prefix-match for every other entry.
  const isPublicPage = isPublicPagePath(unprefixed);

  if (!isDevAuthBypass() && !isPublicPage && !hasAuthSessionCookie(req)) {
    // Crawlers must never be 307'd to /sign-in: a soft-404 on a non-public page
    // wastes crawl budget and suppresses AI-overview inclusion. Return a real 404
    // so bots see a hard signal (real users still get the sign-in redirect below).
    if (CRAWLER_UA.test(req.headers.get("user-agent") ?? "")) {
      return attachSessionCookies(
        req,
        new NextResponse("Not Found", { status: 404 }),
        locale,
        currency,
        country,
        needsCookieWrite,
      );
    }
    // redirectPrefix (locale of the REQUESTED path), not the geo/cookie
    // locale: a request under /en (or unprefixed) must land on /sign-in, not
    // the visitor's geo variant (observed live 2026-08-10: /en/<unknown-slug>
    // bounced a curl from a DE address to /de/sign-in).
    const target = new URL(`${redirectPrefix}/sign-in`, req.url);
    target.searchParams.set("callbackUrl", `${pathname}${req.nextUrl.search}`);
    return attachSessionCookies(
      req,
      NextResponse.redirect(target, 307),
      locale,
      currency,
      country,
      needsCookieWrite,
    );
  }

  // Delegate locale prefix resolution to next-intl. Pass the original pathname
  // so anon content pages skip cookie writes (edge-cacheable).
  const intlResponse = intlMiddleware(req);
  return attachSessionCookies(
    req,
    intlResponse,
    locale,
    currency,
    country,
    needsCookieWrite,
    pathname,
  );
}

export default handleProxy;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

