import type { NextConfig } from "next";
import path from "path";
import createNextIntlPlugin from "next-intl/plugin";
import createMDX from "@next/mdx";
import { CRAWLER_UA } from "./src/lib/crawler-ua";

// Resolve which build directory to serve/build from.
//   build  → NEXT_DIST_DIR (set by deploy) or ".next". Never auto-pick an
//            existing build dir to BUILD into, or we'd overwrite a live build.
//   serve  → ".next" inside the explicit release root selected by PM2.
export function resolveDistDir(_phase: string, _rootDir = __dirname): string {
  void _rootDir;
  if (process.env.NEXT_DIST_DIR) return process.env.NEXT_DIST_DIR;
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
  // Keep jsdom's runtime CSS asset beside the installed package. Bundling it
  // into a server chunk rewrites jsdom's __dirname and makes the sanitizer
  // look for browser/default-stylesheet.css at the repository root.
  serverExternalPackages: ["isomorphic-dompurify", "jsdom"],
  // Don't leak the framework via X-Powered-By (fingerprinting).
  poweredByHeader: false,
  // Serve BLOCKING (non-streamed) HTML to search + AI crawlers. Streaming sends
  // a 200 shell before the page resolves, so notFound() on an unknown blog slug
  // reached bots as HTTP 200 + a "Not found" body (soft-404, kills AIO/index
  // eligibility). Blocking render restores real 404 statuses and gives
  // non-JS AI crawlers (GPTBot, ClaudeBot, Perplexity) complete HTML in one
  // pass. Mirrors CRAWLER_UA in src/proxy.ts — keep the two in sync.
  htmlLimitedBots: CRAWLER_UA,
  // distDir is set per-phase in the default export (see resolveDistDir): an
  // explicit NEXT_DIST_DIR always wins during compilation. PM2 starts from a
  // versioned release root whose physical dist directory is simply `.next`.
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
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "r2.fivemanage.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      // Loom class-recording thumbnails (public cdn, resolved via oEmbed).
      { protocol: "https", hostname: "cdn.loom.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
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
        source: "/(terms|privacy|refund|eula)",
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
              "img-src 'self' data: blob: https://r2.fivemanage.com https://cdn.discordapp.com https://avatars.githubusercontent.com https://images.unsplash.com https://picsum.photos https://*.stripe.com https://i.ytimg.com https://img.youtube.com https://cdn.loom.com https://*.calendly.com https://*.whop.com https://img.whop.com https://www.google.com https://*.gstatic.com https://*.googleusercontent.com https://*.supabase.co https://www.google-analytics.com https://www.googletagmanager.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https://*.stripe.com https://js.whop.com https://*.whop.com https://api.whop.com https://*.posthog.com https://*.turso.io wss://*.turso.io https://*.lottiefiles.com https://lottie.host https://cdn.jsdelivr.net https://unpkg.com https://app.cal.com https://cal.com https://*.calendly.com https://calendly.com https://cloudflareinsights.com https://static.cloudflareinsights.com https://www.google.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://static.opinly.ai https://sdk.opinly.ai",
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

const configuredNext = (phase: string) =>
  withNextIntl(withMDX({ ...nextConfig, distDir: resolveDistDir(phase) }));

export default configuredNext;
