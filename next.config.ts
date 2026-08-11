import type { NextConfig } from "next";
import path from "path";
import fs from "fs";
import { PHASE_PRODUCTION_SERVER } from "next/constants";
import createNextIntlPlugin from "next-intl/plugin";
import createMDX from "@next/mdx";

// Resolve which build directory to serve/build from.
//   build  → NEXT_DIST_DIR (set by deploy) or ".next". Never auto-pick an
//            existing build dir to BUILD into, or we'd overwrite a live build.
//   serve  → NEXT_DIST_DIR, else the newest ".next-build<N>" on disk. This is
//            the CSS-on-restart harden: a bare `pm2 restart` that loses the
//            ecosystem env would otherwise fall back to the empty dev ".next"
//            and serve HTML whose CSS chunks 404. Auto-detecting the latest
//            build keeps a restart serving a real, fully-styled build.
function resolveDistDir(phase: string): string {
  if (process.env.NEXT_DIST_DIR) return process.env.NEXT_DIST_DIR;
  if (phase === PHASE_PRODUCTION_SERVER) {
    try {
      const latest = fs
        .readdirSync(__dirname)
        .filter((d) => /^\.next-build\d+$/.test(d))
        .sort((a, b) => Number(b.slice(11)) - Number(a.slice(11)))[0];
      if (latest) return latest;
    } catch {
      /* fall through to .next */
    }
  }
  return ".next";
}

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// MDX powers the ported FiveM School lessons (src/content/lessons/*.mdx).
// Turbopack requires remark/rehype plugins referenced by string name with
// serializable options (JS functions can't cross into the Rust pipeline) —
// this mirrors quasar-next/next.config.ts exactly.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm"],
    rehypePlugins: [
      // Shiki syntax highlighting; keepBackground:false so the ported dark
      // code surface + window chrome (the Pre component) stay in control.
      ["rehype-pretty-code", { theme: "vitesse-dark", keepBackground: false }],
      "rehype-slug",
      ["rehype-autolink-headings", { behavior: "wrap" }],
    ],
  },
});

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Don't leak the framework via X-Powered-By (fingerprinting).
  poweredByHeader: false,
  // Serve BLOCKING (non-streamed) HTML to search + AI crawlers. Streaming sends
  // a 200 shell before the page resolves, so notFound() on an unknown blog slug
  // reached bots as HTTP 200 + a "Not found" body (soft-404, kills AIO/index
  // eligibility). Blocking render restores real 404 statuses and gives
  // non-JS AI crawlers (GPTBot, ClaudeBot, Perplexity) complete HTML in one
  // pass. Mirrors CRAWLER_UA in src/proxy.ts — keep the two in sync.
  htmlLimitedBots:
    /bot\b|crawl|spider|slurp|googlebot|bingbot|gptbot|oai-searchbot|chatgpt-user|perplexity|claudebot|google-extended|applebot|ccbot|bytespider|amazonbot|facebookexternalhit|embedly|telegrambot|whatsapp|discordbot/i,
  // distDir is set per-phase in the default export (see resolveDistDir): an
  // explicit NEXT_DIST_DIR always wins; otherwise serve falls back to the newest
  // build dir and build falls back to ".next".
  // Allow .md/.mdx files to be treated as pages/imports (lessons are MDX).
  pageExtensions: ["ts", "tsx", "js", "jsx", "md", "mdx"],
  turbopack: {
    root: path.resolve(__dirname),
  },
  // PostHog reverse proxy — avoids ad blockers
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
    ];
  },
  // Retired routes → preserve link equity (cohort, gamification surfaces).
  async redirects() {
    return [
      // Note: /build + /build-my-fivem-server -> /services 301 lives in src/proxy.ts
      // (middleware, fires before gating) per the app's SEO-redirect convention.
      { source: "/cohort", destination: "/#pricing", permanent: true },
      { source: "/:locale/cohort", destination: "/:locale/#pricing", permanent: true },
      { source: "/games", destination: "/dashboard", permanent: true },
      { source: "/:locale/games", destination: "/:locale/dashboard", permanent: true },
      // /members/* are legacy quasaracademy member-profile URLs. They pointed at
      // /community until that surface was deleted, which left a permanent
      // redirect aimed at a route that no longer exists: signed-out visitors
      // bounced to sign-in and signed-in ones landed on a 404. Retargeted to the
      // member home, matching the /games -> /dashboard rule above.
      { source: "/members/:path*", destination: "/dashboard", permanent: true },
      { source: "/:locale/members/:path*", destination: "/:locale/dashboard", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "r2.fivemanage.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      // Loom class-recording thumbnails (public cdn, resolved via oEmbed).
      { protocol: "https", hostname: "cdn.loom.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      // Legacy Google-auth users still carry lh3.googleusercontent.com photo
      // URLs in User.avatar/image; without this the optimizer 400s them.
      { protocol: "https", hostname: "*.googleusercontent.com" },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 31536000, // 1 year for immutable images
  },
  async headers() {
    return [
      // Cache static legal/info pages aggressively
      {
        source: "/(terms|privacy|refund|eula|about-us|compatibility|affiliates)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
        ],
      },
      // Static assets in public/ are content-stable -> cache for a year so repeat
      // views and Lighthouse "efficient cache lifetimes" are satisfied.
      {
        source: "/:dir(images|logos|landing-v2-assets|vendor|uploads|r2-cache|services)/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Security headers for all routes
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          // allow-popups keeps OAuth (Discord/Google/GitHub) + Stripe popups working.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://js.whop.com https://*.vercel-scripts.com https://*.posthog.com https://www.youtube.com https://app.cal.com https://challenges.cloudflare.com https://assets.calendly.com https://static.cloudflareinsights.com https://www.googletagmanager.com https://static.opinly.ai",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://assets.calendly.com",
              "img-src 'self' data: blob: https://r2.fivemanage.com https://cdn.discordapp.com https://avatars.githubusercontent.com https://picsum.photos https://*.stripe.com https://i.ytimg.com https://img.youtube.com https://cdn.loom.com https://*.calendly.com https://*.whop.com https://img.whop.com https://www.google.com https://*.gstatic.com https://*.googleusercontent.com https://*.supabase.co https://www.google-analytics.com https://www.googletagmanager.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https://*.stripe.com https://js.whop.com https://*.whop.com https://api.whop.com https://*.posthog.com https://*.turso.io wss://*.turso.io https://*.lottiefiles.com https://lottie.host https://cdn.jsdelivr.net https://unpkg.com https://app.cal.com https://cal.com https://*.calendly.com https://calendly.com https://cloudflareinsights.com https://static.cloudflareinsights.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://static.opinly.ai https://sdk.opinly.ai",
              "media-src 'self' blob: https://*.r2.cloudflarestorage.com https://r2.fivemanage.com",
              // Website lessons accept sanitized public HTTPS URLs and always
              // render inside a restricted sandbox. `https:` must therefore be
              // allowed here or the browser blocks providers accepted by the API.
              "frame-src 'self' https:",
              "object-src 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },
      // Protected PDFs are intentionally framed by the same-origin classroom
      // viewer. This later, narrower rule overrides the global DENY without
      // allowing any third-party origin to embed member content.
      {
        source: "/api/classroom/media/:assetId",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
    ];
  },
};

export default (phase: string) =>
  withNextIntl(withMDX({ ...nextConfig, distDir: resolveDistDir(phase) }));

